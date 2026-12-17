const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const attendanceController = require('../controllers/attendance_controller');
const internController = require('../controllers/intern_controller');
const employeeController = require('../controllers/employee_controller');
const departmentController = require('../controllers/department_controller');
const formsController = require('../controllers/forms_controller');
const authController = require('../controllers/auth_controller');
const aiController = require('../controllers/ai_controller');
const fileTransferController = require('../controllers/file_transfer_controller');
const timeService = require('../services/time_service');
const storageService = require('../services/storage_service');
const db = require('../db/database');
const { parseToken, requireAuth, requireSuperAdmin } = require('../middleware/auth');

// Mount token parser on all API routes to populate req.user
router.use(parseToken);

// Configure multer file upload for attendance Excel
const uploadsDir = storageService.getRootDir();
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB max for Excel
  fileFilter: (req, file, cb) => {
    if (file.originalname.match(/\.(xls|xlsx)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel (.xls, .xlsx) files are allowed!'), false);
    }
  }
});

// Configure high-capacity streaming Multer for documents, deliverables & network files (Supports up to 10 GB)
const uploadDocument = storageService.createMulterUpload('deliverables', 15 * 1024 * 1024 * 1024);
const uploadForm = storageService.createMulterUpload('forms', 15 * 1024 * 1024 * 1024);
const uploadTransfer = storageService.createMulterUpload('transfers', 15 * 1024 * 1024 * 1024);

// ==========================================
// 1. AUTHENTICATION & SYSTEM USERS (SUPER ADMIN)
// ==========================================
router.post('/auth/login', authController.login);
router.get('/auth/system-users', authController.getSystemUsers);
router.post('/auth/system-users', authController.saveSystemUser);
router.delete('/auth/system-users/:id', authController.deleteSystemUser);
router.get('/email/status', authController.getEmailServiceStatus);

// ==========================================
// 2. INTERNS & IMS DOCUMENT DESK ROUTES
// ==========================================
router.get('/interns', internController.getInterns);
router.post('/interns', internController.createIntern);
router.get('/interns/documents', internController.getDocuments);
router.post('/interns/documents', uploadDocument.single('file'), (req, res, next) => internController.createDocument(req, res, next));
router.get('/interns/documents/:id/download', internController.downloadDocument);
router.get('/interns/documents/:id/view', internController.viewDocument);
router.delete('/interns/documents/:id', internController.deleteDocument);
router.get('/interns/:id', internController.getInternDetail);
router.put('/interns/:id', internController.updateIntern);
router.post('/interns/:id/credentials', internController.manageCredentials);
router.put('/interns/:id/credentials', internController.manageCredentials);
router.post('/interns/:id/certificate', internController.issueCertificate);
router.get('/interns/:id/certificate/pdf', internController.downloadCertificate);
router.post('/interns/:id/certificate/email', internController.emailCertificate);
router.delete('/interns/:id', internController.deleteIntern);

// ==========================================
// 2B. STORAGE VAULT & LAN NETWORK FILE HUB
// ==========================================
router.get('/storage/status', internController.getStorageStatus);
router.get('/system/storage', internController.getStorageStatus);
router.post('/storage/upload', uploadDocument.single('file'), (req, res, next) => internController.createDocument(req, res, next));

// ==========================================
// 3. EMPLOYEE & CREDENTIALS MANAGEMENT (OFFICE ADMIN)
// ==========================================
router.get('/employees', employeeController.getEmployees);
router.post('/employees', employeeController.createEmployee);
router.get('/employees/:id', employeeController.getEmployeeDetail);
router.put('/employees/:id', employeeController.updateEmployee);
router.post('/employees/:id/credentials', employeeController.manageCredentials);
router.delete('/employees/:id', employeeController.deleteEmployee);

// ==========================================
// 4. DYNAMIC DEPARTMENTS MANAGEMENT
// ==========================================
router.get('/departments', departmentController.getDepartments);
router.post('/departments', departmentController.createDepartment);
router.delete('/departments/:name', departmentController.deleteDepartment);

// ==========================================
// 4B. OFFICIAL FORMS & FORMATS DESK (OFFICE ADMIN)
// ==========================================
router.get('/forms', formsController.getForms);
router.get('/forms/:id', formsController.getFormById);
router.post('/forms', uploadForm.single('file'), (req, res, next) => formsController.createForm(req, res, next));
router.put('/forms/:id', uploadForm.single('file'), (req, res, next) => formsController.updateForm(req, res, next));
router.delete('/forms/:id', formsController.deleteForm);
router.get('/forms/:id/download', formsController.downloadForm);
router.get('/forms/:id/view', formsController.viewForm);

// ==========================================
// 5. ATTENDANCE & EXCEL INGESTION ROUTES
// ==========================================
router.post('/attendance/upload', upload.single('file'), attendanceController.uploadExcel);
router.post('/attendance/ingest', attendanceController.ingestData);
router.get('/attendance/periods', attendanceController.getAvailablePeriods);
router.delete('/attendance/clear', attendanceController.clearData);
router.get('/dashboard/stats', attendanceController.getDashboardStats);
router.get('/attendance/records', attendanceController.getRecords);
router.get('/analytics', attendanceController.getAnalytics);

// ==========================================
// 6. EXPORT ROUTES
// ==========================================
router.get('/export/excel', attendanceController.exportExcel);
router.get('/export/pdf', attendanceController.exportPDF);

// ==========================================
// 7. SYSTEM AUDIT LOGS
// ==========================================
router.get('/audit-logs', attendanceController.getAuditLogs);

// ==========================================
// 8. TIME SYNC & HEALTH CHECK
// ==========================================
router.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Enterprise Attendance & Operations Backend Operational',
    timestamp_12h: new Date().toLocaleString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }),
    timestamp_iso: new Date().toISOString()
  });
});

router.get('/time', (req, res) => {
  res.json(timeService.getTimePayload());
});

router.post('/time', (req, res) => {
  try {
    const { date, reset } = req.body;
    if (reset) {
      const now = timeService.resetServerTime();
      return res.json({ 
        success: true, 
        message: 'Server time reset to system clock', 
        now: now.toISOString(),
        payload: timeService.getTimePayload() 
      });
    }
    if (!date) {
      return res.status(400).json({ 
        success: false, 
        error: 'date string is required (e.g. "2026-10-09 11:30:00" or "2026-10-01")' 
      });
    }
    const updated = timeService.setServerTime(date);
    res.json({
      success: true,
      message: 'Server time set successfully',
      server_date: updated.toISOString(),
      payload: timeService.getTimePayload()
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ==========================================
// 9. OFFICIAL HOLIDAYS (Govt of Assam GAD Notified)
// ==========================================
const getWeekendOffSaturdays = (year, idStart = 1000) => {
  const list = [];
  let idCounter = idStart;
  for (let m = 0; m < 12; m++) {
    let satCount = 0;
    const daysInMonth = new Date(year, m + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, m, d);
      if (dateObj.getDay() === 6) {
        satCount++;
        if (satCount === 2 || satCount === 4) {
          const dateStr = `${year}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const label = satCount === 2 ? '2nd Saturday (Weekend Off)' : '4th Saturday (Weekend Off)';
          list.push({
            id: idCounter++,
            date: dateStr,
            title: label,
            name: label,
            category: 'Weekend Off',
            type: 'Weekend Off',
            day: 'Saturday',
            description: `Official Govt of Assam ${satCount === 2 ? '2nd' : '4th'} Saturday weekend off holiday.`
          });
        }
      }
    }
  }
  return list;
};

// Official Assam Government (GAD) Holiday Notification Roster 2026 (e-file No. 221561/440)
const OFFICIAL_GAD_HOLIDAYS_2026 = [
  // GAZETTED HOLIDAYS (35 Items) - Section 1
  { id: 1, date: '2026-01-14', title: 'Magh Bihu & Tusu Puja', name: 'Magh Bihu & Tusu Puja', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Assam harvest festival and Tusu Puja celebrations.' },
  { id: 2, date: '2026-01-15', title: 'Magh Bihu', name: 'Magh Bihu', category: 'Gazetted', type: 'Gazetted', day: 'Thursday', description: 'Traditional harvest festival celebrated across Assam.' },
  { id: 3, date: '2026-01-23', title: "Netaji's Birthday", name: "Netaji's Birthday", category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Birth anniversary of Netaji Subhas Chandra Bose.' },
  { id: 4, date: '2026-01-26', title: 'Republic Day', name: 'Republic Day', category: 'Gazetted', type: 'Gazetted', day: 'Monday', description: 'National holiday commemorating the adoption of the Constitution of India.' },
  { id: 5, date: '2026-01-27', title: 'Gwthar Bathou San', name: 'Gwthar Bathou San', category: 'Gazetted', type: 'Gazetted', day: 'Tuesday', description: 'Traditional Bathou religious and cultural observance.' },
  { id: 6, date: '2026-01-31', title: 'Me-Dam-Me-Phi', name: 'Me-Dam-Me-Phi', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Ahom ancestor worship festival observed in Assam.' },
  { id: 7, date: '2026-02-01', title: 'Bir Chilaray Divas', name: 'Bir Chilaray Divas', category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: 'Day commemorating the legendary Koch general Bir Chilaray.' },
  { id: 8, date: '2026-03-03', title: 'Dol Jatra', name: 'Dol Jatra', category: 'Gazetted', type: 'Gazetted', day: 'Tuesday', description: 'Festival of colours and traditional Dol Jatra celebrations.' },
  { id: 9, date: '2026-03-21', title: 'Id-Ul-Fitr', name: 'Id-Ul-Fitr', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Festival marking the conclusion of Ramadan.' },
  { id: 10, date: '2026-04-03', title: 'Good Friday', name: 'Good Friday', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Christian observance commemorating the crucifixion of Jesus Christ.' },
  { id: 11, date: '2026-04-14', title: 'Bohag Bihu', name: 'Bohag Bihu', category: 'Gazetted', type: 'Gazetted', day: 'Tuesday', description: 'Assamese New Year and the beginning of Rongali Bihu celebrations.' },
  { id: 12, date: '2026-04-15', title: 'Bohag Bihu (Day 2)', name: 'Bohag Bihu (Day 2)', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Second day of the Rongali Bihu celebrations.' },
  { id: 13, date: '2026-04-16', title: 'Bohag Bihu (Day 3)', name: 'Bohag Bihu (Day 3)', category: 'Gazetted', type: 'Gazetted', day: 'Thursday', description: 'Third day of the Rongali Bihu celebrations.' },
  { id: 14, date: '2026-04-18', title: 'Tithi of Damodar Deva', name: 'Tithi of Damodar Deva', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Commemoration of the Tithi of Vaishnavite saint Damodar Deva.' },
  { id: 15, date: '2026-04-21', title: 'Sati Sadhini Divas', name: 'Sati Sadhini Divas', category: 'Gazetted', type: 'Gazetted', day: 'Tuesday', description: 'Day commemorating Sati Sadhini and her historical legacy.' },
  { id: 16, date: '2026-05-01', title: 'May Day & Budha Purnima', name: 'May Day & Budha Purnima', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: "International Workers' Day and Buddha Purnima." },
  { id: 17, date: '2026-05-27', title: 'Id-ul-Zuha', name: 'Id-ul-Zuha', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Eid al-Adha, the Islamic festival of sacrifice.' },
  { id: 18, date: '2026-06-01', title: 'Janmotsav of Sri Sri Madhabdeva', name: 'Janmotsav of Sri Sri Madhabdeva', category: 'Gazetted', type: 'Gazetted', day: 'Monday', description: 'Birth anniversary celebration of Vaishnavite saint Sri Sri Madhabdeva.' },
  { id: 19, date: '2026-08-15', title: 'Independence Day', name: 'Independence Day', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: "National holiday commemorating India's independence." },
  { id: 20, date: '2026-09-01', title: 'Tirubhav Tithi of Sri Sri Madhabdeva', name: 'Tirubhav Tithi of Sri Sri Madhabdeva', category: 'Gazetted', type: 'Gazetted', day: 'Tuesday', description: 'Commemoration of the Tirubhav Tithi of Sri Sri Madhabdeva.' },
  { id: 21, date: '2026-09-04', title: 'Janmastomi', name: 'Janmastomi', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Festival celebrating the birth of Lord Krishna.' },
  { id: 22, date: '2026-09-12', title: 'Tirubhav Tithi of Srimanta Sankardeva', name: 'Tirubhav Tithi of Srimanta Sankardeva', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Commemoration of the passing anniversary of Srimanta Sankardeva.' },
  { id: 23, date: '2026-09-21', title: 'Janmotsav of Srimanta Sankardeva', name: 'Janmotsav of Srimanta Sankardeva', category: 'Gazetted', type: 'Gazetted', day: 'Monday', description: 'Birth anniversary celebration of Srimanta Sankardeva.' },
  { id: 24, date: '2026-09-22', title: 'Karam Puja', name: 'Karam Puja', category: 'Gazetted', type: 'Gazetted', day: 'Tuesday', description: 'Traditional Karam Puja festival observed by communities across Assam.' },
  { id: 25, date: '2026-10-02', title: 'Birthday of Mahatma Gandhi', name: 'Birthday of Mahatma Gandhi', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Birth anniversary of Mahatma Gandhi and national holiday.' },
  { id: 26, date: '2026-10-18', title: 'Kati Bihu & Durga Puja', name: 'Kati Bihu & Durga Puja', category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: 'Kati Bihu observance and Durga Puja festival.' },
  { id: 27, date: '2026-10-19', title: 'Durga Puja & Vijaya Dashomi', name: 'Durga Puja & Vijaya Dashomi', category: 'Gazetted', type: 'Gazetted', day: 'Monday', description: 'Durga Puja and Vijaya Dashomi celebrations.' },
  { id: 28, date: '2026-10-20', title: 'Durga Puja (Day 3)', name: 'Durga Puja (Day 3)', category: 'Gazetted', type: 'Gazetted', day: 'Tuesday', description: 'Durga Puja festival holiday.' },
  { id: 29, date: '2026-10-21', title: 'Durga Puja (Day 4)', name: 'Durga Puja (Day 4)', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Durga Puja festival holiday.' },
  { id: 30, date: '2026-11-08', title: 'Kali Puja & Diwali', name: 'Kali Puja & Diwali', category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: 'Festival of lights and Kali Puja celebrations.' },
  { id: 31, date: '2026-11-11', title: 'Bhatri Dwitiya', name: 'Bhatri Dwitiya', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Traditional festival celebrating the bond between brothers and sisters.' },
  { id: 32, date: '2026-11-15', title: 'Chhath Puja', name: 'Chhath Puja', category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: 'Traditional Hindu festival dedicated to the worship of the Sun.' },
  { id: 33, date: '2026-11-24', title: "Guru Nanak's Birthday & Lachit Divas", name: "Guru Nanak's Birthday & Lachit Divas", category: 'Gazetted', type: 'Gazetted', day: 'Tuesday', description: 'Birth anniversary of Guru Nanak and Lachit Divas commemorating Lachit Borphukan.' },
  { id: 34, date: '2026-12-02', title: 'Asom Divas (Su-Ka-Pha Divas)', name: 'Asom Divas (Su-Ka-Pha Divas)', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Commemorates Chaolung Sukaphaa, founder of the Ahom Kingdom.' },
  { id: 35, date: '2026-12-25', title: 'Christmas Day', name: 'Christmas Day', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Christmas Day celebrations.' },

  // HALF HOLIDAY (1 Item) - Section 2
  { id: 36, date: '2026-10-25', title: 'Lakshmi Puja', name: 'Lakshmi Puja', category: 'Half Holiday', type: 'Half Holiday', day: 'Sunday', description: 'Lakshmi Puja; offices and courts remain closed after 1 P.M.' },

  // RESTRICTED HOLIDAYS (39 Items) - Section 5
  { id: 37, date: '2026-01-01', title: "New Year's Day", name: "New Year's Day", category: 'Restricted', type: 'Restricted', day: 'Thursday', description: 'First day of the Gregorian calendar year.' },
  { id: 38, date: '2026-01-05', title: 'Rongker Karkli', name: 'Rongker Karkli', category: 'Restricted', type: 'Restricted', day: 'Monday', description: 'Traditional Karbi cultural and religious festival.' },
  { id: 39, date: '2026-01-13', title: 'Uruka of Magh Bihu', name: 'Uruka of Magh Bihu', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Traditional eve of Magh Bihu marked by community feasts and celebrations.' },
  { id: 40, date: '2026-01-17', title: 'Silpi Divas', name: 'Silpi Divas', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Day commemorating artists and cultural practitioners of Assam.' },
  { id: 41, date: '2026-01-27', title: 'Busu Dima Festival', name: 'Busu Dima Festival', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Traditional festival of the Dimasa community.' },
  { id: 42, date: '2026-02-04', title: 'Shab-E-Barat', name: 'Shab-E-Barat', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Islamic night of prayer and remembrance.' },
  { id: 43, date: '2026-02-15', title: 'Sivaratri', name: 'Sivaratri', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Hindu festival dedicated to Lord Shiva.' },
  { id: 44, date: '2026-02-17', title: 'Karbi-Dehal-Kachir Dom', name: 'Karbi-Dehal-Kachir Dom', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Traditional Karbi cultural observance.' },
  { id: 45, date: '2026-02-18', title: 'Ali Aye Ligang', name: 'Ali Aye Ligang', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Traditional Mising agricultural festival marking the beginning of sowing season.' },
  { id: 46, date: '2026-03-02', title: 'Khring Khring Baithow Puja', name: 'Khring Khring Baithow Puja', category: 'Restricted', type: 'Restricted', day: 'Monday', description: 'Traditional Baithow Puja observance.' },
  { id: 47, date: '2026-03-17', title: 'Lailatur Qadar', name: 'Lailatur Qadar', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Islamic night of special prayer and spiritual observance.' },
  { id: 48, date: '2026-03-25', title: 'Tora Chira Bihu', name: 'Tora Chira Bihu', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Traditional Bihu observance in Assam.' },
  { id: 49, date: '2026-03-31', title: 'Mahabir Jayanti', name: 'Mahabir Jayanti', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Birth anniversary of Lord Mahavira.' },
  { id: 50, date: '2026-04-04', title: 'Easter Saturday', name: 'Easter Saturday', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Christian observance preceding Easter Sunday.' },
  { id: 51, date: '2026-04-15', title: 'Deuri Bihu', name: 'Deuri Bihu', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Traditional Bihu festival observed by the Deori community.' },
  { id: 52, date: '2026-04-18', title: 'Birthday of Gurudev Kalicharan Brahma', name: 'Birthday of Gurudev Kalicharan Brahma', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Birth anniversary of social and religious reformer Gurudev Kalicharan Brahma.' },
  { id: 53, date: '2026-04-22', title: 'Tithi of Gopal Dev', name: 'Tithi of Gopal Dev', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Commemoration of the Tithi of saint Gopal Dev.' },
  { id: 54, date: '2026-05-01', title: 'Sati Radhika Utsav', name: 'Sati Radhika Utsav', category: 'Restricted', type: 'Restricted', day: 'Friday', description: 'Traditional religious and cultural observance commemorating Sati Radhika.' },
  { id: 55, date: '2026-05-16', title: 'Tithi of Hari Dev', name: 'Tithi of Hari Dev', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Commemoration of the Tithi of Hari Dev.' },
  { id: 56, date: '2026-05-23', title: 'Birthday of Sri Sri Krishnaguru', name: 'Birthday of Sri Sri Krishnaguru', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Birth anniversary celebration of Sri Sri Krishnaguru.' },
  { id: 57, date: '2026-05-24', title: 'Motak Roja Swargadeo Sarbananda Singha Divas', name: 'Motak Roja Swargadeo Sarbananda Singha Divas', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Day commemorating Swargadeo Sarbananda Singha.' },
  { id: 58, date: '2026-05-31', title: 'Baikhowa Festival', name: 'Baikhowa Festival', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Traditional Baikhowa festival celebrated by the Rabha community.' },
  { id: 59, date: '2026-06-20', title: 'Death Anniversary of Bishnu Prasad Rabha', name: 'Death Anniversary of Bishnu Prasad Rabha', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Death anniversary of noted Assamese cultural icon Bishnu Prasad Rabha.' },
  { id: 60, date: '2026-06-30', title: 'Hul Divas', name: 'Hul Divas', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Day commemorating the Santhal Hul uprising.' },
  { id: 61, date: '2026-07-13', title: 'Birthday of Nepali Poet Bhanu Bhakta Acharya', name: 'Birthday of Nepali Poet Bhanu Bhakta Acharya', category: 'Restricted', type: 'Restricted', day: 'Monday', description: 'Birth anniversary of Nepali poet Bhanu Bhakta Acharya.' },
  { id: 62, date: '2026-08-13', title: 'Death Anniversary of Bir Tikendrajit', name: 'Death Anniversary of Bir Tikendrajit', category: 'Restricted', type: 'Restricted', day: 'Thursday', description: 'Death anniversary of Manipuri freedom fighter Bir Tikendrajit.' },
  { id: 63, date: '2026-08-26', title: 'Fateha-e-Dwaz-Daham', name: 'Fateha-e-Dwaz-Daham', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Islamic religious observance.' },
  { id: 64, date: '2026-09-15', title: 'Nau khai Festival', name: 'Nau khai Festival', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Traditional harvest festival celebrating the first consumption of newly harvested grain.' },
  { id: 65, date: '2026-09-16', title: 'Birthday of Sri Sri Thakur Anukul Chandra', name: 'Birthday of Sri Sri Thakur Anukul Chandra', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Birth anniversary of spiritual teacher Sri Sri Thakur Anukul Chandra.' },
  { id: 66, date: '2026-11-01', title: 'Kuki Chavang Kut', name: 'Kuki Chavang Kut', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Traditional harvest festival of the Kuki community.' },
  { id: 67, date: '2026-11-07', title: 'Wangala Festival', name: 'Wangala Festival', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Traditional harvest festival of the Garo community.' },
  { id: 68, date: '2026-11-11', title: 'Abhibhav Tithi of Sri Sri Bhubaneswar Sadhu Thakur', name: 'Abhibhav Tithi of Sri Sri Bhubaneswar Sadhu Thakur', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Religious observance commemorating Sri Sri Bhubaneswar Sadhu Thakur.' },
  { id: 69, date: '2026-11-19', title: 'Bir Raghav Moran Divas', name: 'Bir Raghav Moran Divas', category: 'Restricted', type: 'Restricted', day: 'Thursday', description: 'Day commemorating Bir Raghav Moran.' },
  { id: 70, date: '2026-11-24', title: 'Death Anniversary of Guru Teg Bahadur Ji', name: 'Death Anniversary of Guru Teg Bahadur Ji', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Death anniversary of Sikh Guru Teg Bahadur Ji.' },
  { id: 71, date: '2026-12-05', title: 'Sikpui Ruoi (Harvest Festival of Hmar Community)', name: 'Sikpui Ruoi', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Harvest festival of the Hmar community.' },
  { id: 72, date: '2026-12-10', title: "Martyr's Day", name: "Martyr's Day", category: 'Restricted', type: 'Restricted', day: 'Thursday', description: 'Day commemorating martyrs and their sacrifices.' },
  { id: 73, date: '2026-12-19', title: 'Death Anniversary of Shree Shree Aniruddhadev', name: 'Death Anniversary of Shree Shree Aniruddhadev', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Death anniversary commemorating Shree Shree Aniruddhadev.' },
  { id: 74, date: '2026-12-22', title: 'Gaan Ngai', name: 'Gaan Ngai', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Traditional festival of the Zeliangrong community.' },
  { id: 75, date: '2026-12-24', title: 'Christmas Eve', name: 'Christmas Eve', category: 'Restricted', type: 'Restricted', day: 'Thursday', description: 'Christian observance on the eve of Christmas.' },

  // SPECIAL CASUAL LEAVE (4 Items) - Section 10
  { id: 76, date: '2026-07-09', title: 'Matri Pitri Vandana (Phase 1)', name: 'Matri Pitri Vandana (Phase 1)', category: 'Special Casual Leave', type: 'Special Casual Leave', day: 'Thursday', description: 'Special Casual Leave for State Govt employees (clubbed with 2nd Saturday & Sunday).' },
  { id: 77, date: '2026-07-10', title: 'Matri Pitri Vandana (Phase 1)', name: 'Matri Pitri Vandana (Phase 1)', category: 'Special Casual Leave', type: 'Special Casual Leave', day: 'Friday', description: 'Special Casual Leave for State Govt employees (clubbed with 2nd Saturday & Sunday).' },
  { id: 78, date: '2026-07-23', title: 'Matri Pitri Vandana (Phase 2)', name: 'Matri Pitri Vandana (Phase 2)', category: 'Special Casual Leave', type: 'Special Casual Leave', day: 'Thursday', description: 'Special Casual Leave for State Govt employees (clubbed with 4th Saturday & Sunday).' },
  { id: 79, date: '2026-07-24', title: 'Matri Pitri Vandana (Phase 2)', name: 'Matri Pitri Vandana (Phase 2)', category: 'Special Casual Leave', type: 'Special Casual Leave', day: 'Friday', description: 'Special Casual Leave for State Govt employees (clubbed with 4th Saturday & Sunday).' }
];

// Official Assam Government (GAD) Holiday Notification Roster 2027 (e-file No. 221561/445)
const OFFICIAL_GAD_HOLIDAYS_2027 = [
  // GAZETTED HOLIDAYS (37 Items) - Section 1
  { id: 201, date: '2027-01-15', title: 'Magh Bihu & Tusu Puja', name: 'Magh Bihu & Tusu Puja', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Assam harvest festival and Tusu Puja celebrations.' },
  { id: 202, date: '2027-01-16', title: 'Magh Bihu & Tusu Puja (Day 2)', name: 'Magh Bihu & Tusu Puja (Day 2)', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Second day of Magh Bihu & Tusu Puja celebrations.' },
  { id: 203, date: '2027-01-23', title: "Netaji's Birthday", name: "Netaji's Birthday", category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Birth anniversary of Netaji Subhas Chandra Bose.' },
  { id: 204, date: '2027-01-26', title: 'Republic Day / Gwthar Bathou San', name: 'Republic Day / Gwthar Bathou San', category: 'Gazetted', type: 'Gazetted', day: 'Tuesday', description: 'National holiday commemorating the Constitution of India and Gwthar Bathou San observance.' },
  { id: 205, date: '2027-01-31', title: 'Me-Dam-Me-Phi', name: 'Me-Dam-Me-Phi', category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: 'Ahom ancestor worship festival observed in Assam.' },
  { id: 206, date: '2027-02-17', title: 'Ali Aye Ligang', name: 'Ali Aye Ligang', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Traditional Mising agricultural festival marking the beginning of the sowing season.' },
  { id: 207, date: '2027-02-20', title: 'Bir Chilaray Divas', name: 'Bir Chilaray Divas', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Day commemorating the legendary Koch general Bir Chilaray.' },
  { id: 208, date: '2027-03-10', title: 'Id-Ul-Fitr', name: 'Id-Ul-Fitr', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Festival marking the conclusion of Ramadan.' },
  { id: 209, date: '2027-03-22', title: 'Dol Jatra', name: 'Dol Jatra', category: 'Gazetted', type: 'Gazetted', day: 'Monday', description: 'Festival of colours and traditional Dol Jatra celebrations.' },
  { id: 210, date: '2027-03-26', title: 'Good Friday', name: 'Good Friday', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Christian observance commemorating the crucifixion of Jesus Christ.' },
  { id: 211, date: '2027-04-14', title: 'Bohag Bihu', name: 'Bohag Bihu', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Assamese New Year and the beginning of Rongali Bihu celebrations.' },
  { id: 212, date: '2027-04-15', title: 'Bohag Bihu (Day 2)', name: 'Bohag Bihu (Day 2)', category: 'Gazetted', type: 'Gazetted', day: 'Thursday', description: 'Second day of the official Bohag Bihu celebrations.' },
  { id: 213, date: '2027-04-16', title: 'Bohag Bihu (Day 3)', name: 'Bohag Bihu (Day 3)', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Third day of the official Bohag Bihu celebrations.' },
  { id: 214, date: '2027-04-21', title: 'Sati Sadhani Divas', name: 'Sati Sadhani Divas', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Day commemorating Sati Sadhani and her historical legacy.' },
  { id: 215, date: '2027-05-01', title: 'May Day', name: 'May Day', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: "International Workers' Day." },
  { id: 216, date: '2027-05-07', title: 'Tithi of Damodar Deva', name: 'Tithi of Damodar Deva', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Commemoration of the Tithi of Vaishnavite saint Damodar Deva.' },
  { id: 217, date: '2027-05-17', title: 'Id-ul-Zuha', name: 'Id-ul-Zuha', category: 'Gazetted', type: 'Gazetted', day: 'Monday', description: 'Eid al-Adha, the Islamic festival of sacrifice.' },
  { id: 218, date: '2027-05-20', title: 'Buddha Purnima', name: 'Buddha Purnima', category: 'Gazetted', type: 'Gazetted', day: 'Thursday', description: 'Festival commemorating the birth, enlightenment, and passing of Gautama Buddha.' },
  { id: 219, date: '2027-05-21', title: 'Janmotsav of Sri Sri Madhabdeva', name: 'Janmotsav of Sri Sri Madhabdeva', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Birth anniversary celebration of Vaishnavite saint Sri Sri Madhabdeva.' },
  { id: 220, date: '2027-08-15', title: 'Independence Day', name: 'Independence Day', category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: "National holiday commemorating India's independence." },
  { id: 221, date: '2027-08-22', title: 'Tirubhav Tithi of Sri Sri Madhabdeva', name: 'Tirubhav Tithi of Sri Sri Madhabdeva', category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: 'Commemoration of the Tirubhav Tithi of Sri Sri Madhabdeva.' },
  { id: 222, date: '2027-08-25', title: 'Janmastomi', name: 'Janmastomi', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Festival celebrating the birth of Lord Krishna.' },
  { id: 223, date: '2027-09-02', title: 'Tirubhav Tithi of Srimanta Sankardeva', name: 'Tirubhav Tithi of Srimanta Sankardeva', category: 'Gazetted', type: 'Gazetted', day: 'Thursday', description: 'Commemoration of the passing anniversary of Srimanta Sankardeva.' },
  { id: 224, date: '2027-09-11', title: 'Karam Puja', name: 'Karam Puja', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Traditional Karam Puja festival observed by communities across Assam.' },
  { id: 225, date: '2027-10-02', title: 'Birth day of Mahatma Gandhi', name: 'Birth day of Mahatma Gandhi', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Birth anniversary of Mahatma Gandhi and national holiday.' },
  { id: 226, date: '2027-10-07', title: 'Durga Puja', name: 'Durga Puja', category: 'Gazetted', type: 'Gazetted', day: 'Thursday', description: 'Durga Puja festival holiday (Day 1).' },
  { id: 227, date: '2027-10-08', title: 'Durga Puja (Day 2)', name: 'Durga Puja (Day 2)', category: 'Gazetted', type: 'Gazetted', day: 'Friday', description: 'Durga Puja festival holiday (Day 2).' },
  { id: 228, date: '2027-10-09', title: 'Durga Puja (Day 3)', name: 'Durga Puja (Day 3)', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Durga Puja festival holiday (Day 3).' },
  { id: 229, date: '2027-10-10', title: 'Vijoya Dashomi / Janmotsav of Sri Sri Sankardeva', name: 'Vijoya Dashomi / Janmotsav of Sri Sri Sankardeva', category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: 'Vijoya Dashomi and birth anniversary celebration of Srimanta Sankardeva.' },
  { id: 230, date: '2027-10-18', title: 'Kati Bihu', name: 'Kati Bihu', category: 'Gazetted', type: 'Gazetted', day: 'Monday', description: 'Traditional Kati Bihu (Kongali Bihu) observance in Assam.' },
  { id: 231, date: '2027-10-28', title: 'Kali Puja & Diwali', name: 'Kali Puja & Diwali', category: 'Gazetted', type: 'Gazetted', day: 'Thursday', description: 'Festival of lights and Kali Puja celebrations.' },
  { id: 232, date: '2027-10-31', title: 'Bhatri Dwitiya', name: 'Bhatri Dwitiya', category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: 'Traditional festival celebrating the bond between brothers and sisters.' },
  { id: 233, date: '2027-11-04', title: 'Chhath Puja', name: 'Chhath Puja', category: 'Gazetted', type: 'Gazetted', day: 'Thursday', description: 'Traditional Hindu festival dedicated to the worship of the Sun.' },
  { id: 234, date: '2027-11-14', title: "Guru Nanak's Birth day", name: "Guru Nanak's Birth day", category: 'Gazetted', type: 'Gazetted', day: 'Sunday', description: 'Birth anniversary of Guru Nanak Dev Ji.' },
  { id: 235, date: '2027-11-24', title: 'Lachit Divas', name: 'Lachit Divas', category: 'Gazetted', type: 'Gazetted', day: 'Wednesday', description: 'Day commemorating the legendary Ahom general Lachit Borphukan.' },
  { id: 236, date: '2027-12-02', title: 'Asom Divas (Su-ka-Pha Divas)', name: 'Asom Divas (Su-ka-Pha Divas)', category: 'Gazetted', type: 'Gazetted', day: 'Thursday', description: 'Commemorates Chaolung Sukaphaa, founder of the Ahom Kingdom.' },
  { id: 237, date: '2027-12-25', title: 'Christmas Day', name: 'Christmas Day', category: 'Gazetted', type: 'Gazetted', day: 'Saturday', description: 'Christmas Day celebrations.' },

  // HALF HOLIDAY (1 Item) - Section 2
  { id: 238, date: '2027-10-15', title: 'Lakshmi Puja', name: 'Lakshmi Puja', category: 'Half Holiday', type: 'Half Holiday', day: 'Friday', description: 'Lakshmi Puja; offices and courts remain closed after 1 P.M.' },

  // RESTRICTED HOLIDAYS (39 Items) - Section 5
  { id: 239, date: '2027-01-01', title: "New Year's Day", name: "New Year's Day", category: 'Restricted', type: 'Restricted', day: 'Friday', description: 'First day of the Gregorian calendar year.' },
  { id: 240, date: '2027-01-05', title: 'Rongker Karkli', name: 'Rongker Karkli', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Traditional Karbi cultural and religious festival.' },
  { id: 241, date: '2027-01-14', title: 'Uruka of Magh Bihu', name: 'Uruka of Magh Bihu', category: 'Restricted', type: 'Restricted', day: 'Thursday', description: 'Traditional eve of Magh Bihu marked by community feasts and celebrations.' },
  { id: 242, date: '2027-01-17', title: 'Silpi Divas', name: 'Silpi Divas', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Day commemorating artists and cultural practitioners of Assam.' },
  { id: 243, date: '2027-01-24', title: 'Shab-E-Barat', name: 'Shab-E-Barat', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Islamic night of prayer and remembrance.' },
  { id: 244, date: '2027-01-27', title: 'Busu Dima Festival', name: 'Busu Dima Festival', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Traditional festival of the Dimasa community.' },
  { id: 245, date: '2027-02-16', title: 'Karbi-Dehal-Kachir Dom', name: 'Karbi-Dehal-Kachir Dom', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Traditional Karbi cultural observance.' },
  { id: 246, date: '2027-03-06', title: 'Sivaratri', name: 'Sivaratri', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Hindu festival dedicated to Lord Shiva.' },
  { id: 247, date: '2027-03-07', title: 'Lailatur Qadar', name: 'Lailatur Qadar', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Islamic night of special prayer and spiritual observance.' },
  { id: 248, date: '2027-03-13', title: 'Baha Parab', name: 'Baha Parab', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Traditional spring festival celebrated by the Santhal community.' },
  { id: 249, date: '2027-03-15', title: 'Khring Khring Baithow Puja', name: 'Khring Khring Baithow Puja', category: 'Restricted', type: 'Restricted', day: 'Monday', description: 'Traditional Baithow Puja observance.' },
  { id: 250, date: '2027-03-24', title: 'Tora Chira Bihu', name: 'Tora Chira Bihu', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Traditional Bihu observance in Assam.' },
  { id: 251, date: '2027-03-27', title: 'Easter Saturday', name: 'Easter Saturday', category: 'Restricted', type: 'Restricted', day: 'Saturday', description: 'Christian observance preceding Easter Sunday.' },
  { id: 252, date: '2027-04-18', title: 'Birthday of Gurudev Kalicharan Brahma', name: 'Birthday of Gurudev Kalicharan Brahma', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Birth anniversary of social and religious reformer Gurudev Kalicharan Brahma.' },
  { id: 253, date: '2027-04-19', title: 'Mahabir Jayanti', name: 'Mahabir Jayanti', category: 'Restricted', type: 'Restricted', day: 'Monday', description: 'Birth anniversary of Lord Mahavira.' },
  { id: 254, date: '2027-04-21', title: 'Deuri Bihu', name: 'Deuri Bihu', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Traditional Bihu festival observed by the Deori community.' },
  { id: 255, date: '2027-04-22', title: 'Moran Bihu', name: 'Moran Bihu', category: 'Restricted', type: 'Restricted', day: 'Thursday', description: 'Traditional Bihu festival observed by the Moran community.' },
  { id: 256, date: '2027-05-11', title: 'Tithi of Gopal Dev', name: 'Tithi of Gopal Dev', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Commemoration of the Tithi of saint Gopal Dev.' },
  { id: 257, date: '2027-05-20', title: 'Sati Radhika Utsav / Baikhowa Festival', name: 'Sati Radhika Utsav / Baikhowa Festival', category: 'Restricted', type: 'Restricted', day: 'Thursday', description: 'Traditional observance commemorating Sati Radhika and Baikhowa festival of the Rabha community.' },
  { id: 258, date: '2027-05-24', title: 'Motak Roja Swargadeo Sarbnanda Singha Divas', name: 'Motak Roja Swargadeo Sarbnanda Singha Divas', category: 'Restricted', type: 'Restricted', day: 'Monday', description: 'Day commemorating Swargadeo Sarbananda Singha.' },
  { id: 259, date: '2027-06-04', title: 'Tithi of Hari Dev', name: 'Tithi of Hari Dev', category: 'Restricted', type: 'Restricted', day: 'Friday', description: 'Commemoration of the Tithi of Hari Dev.' },
  { id: 260, date: '2027-06-11', title: 'Birthday of Sri Sri Krishnaguru', name: 'Birthday of Sri Sri Krishnaguru', category: 'Restricted', type: 'Restricted', day: 'Friday', description: 'Birth anniversary celebration of Sri Sri Krishnaguru.' },
  { id: 261, date: '2027-06-20', title: 'Death Anniversary of Bishnu Prasad Rabha', name: 'Death Anniversary of Bishnu Prasad Rabha', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Death anniversary of noted Assamese cultural icon Bishnu Prasad Rabha.' },
  { id: 262, date: '2027-06-30', title: 'Hul Divas', name: 'Hul Divas', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Day commemorating the Santhal Hul uprising.' },
  { id: 263, date: '2027-07-05', title: 'Rath Yatra', name: 'Rath Yatra', category: 'Restricted', type: 'Restricted', day: 'Monday', description: 'Traditional Hindu chariot festival.' },
  { id: 264, date: '2027-07-13', title: 'Birth day of Nepali Poet Bhanu Bhakta Acharya', name: 'Birth day of Nepali Poet Bhanu Bhakta Acharya', category: 'Restricted', type: 'Restricted', day: 'Tuesday', description: 'Birth anniversary of Nepali poet Bhanu Bhakta Acharya.' },
  { id: 265, date: '2027-08-13', title: 'Death Anniversary of Bir Tikendrajit', name: 'Death Anniversary of Bir Tikendrajit', category: 'Restricted', type: 'Restricted', day: 'Friday', description: 'Death anniversary of Manipuri freedom fighter Bir Tikendrajit.' },
  { id: 266, date: '2027-08-15', title: 'Fateha-e-Dwaz-Daham', name: 'Fateha-e-Dwaz-Daham', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Islamic religious observance.' },
  { id: 267, date: '2027-09-05', title: 'Nau Khai Festival', name: 'Nau Khai Festival', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Traditional harvest festival celebrating the first consumption of newly harvested grain.' },
  { id: 268, date: '2027-09-16', title: 'Birth day of Sri Sri Thakur Anukul Chandra', name: 'Birth day of Sri Sri Thakur Anukul Chandra', category: 'Restricted', type: 'Restricted', day: 'Thursday', description: 'Birth anniversary of spiritual teacher Sri Sri Thakur Anukul Chandra.' },
  { id: 269, date: '2027-10-31', title: 'Abhirbhab Tithi of Sri Sri Bhubaneswar Sadhu Thakur / Langkhon Festival', name: 'Abhirbhab Tithi of Sri Sri Bhubaneswar Sadhu Thakur / Langkhon Festival', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Religious observance commemorating Sri Sri Bhubaneswar Sadhu Thakur and Langkhon festival.' },
  { id: 270, date: '2027-11-01', title: 'Kuki Chavang Kut', name: 'Kuki Chavang Kut', category: 'Restricted', type: 'Restricted', day: 'Monday', description: 'Traditional harvest festival of the Kuki community.' },
  { id: 271, date: '2027-11-07', title: 'Wangala Festival', name: 'Wangala Festival', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Traditional harvest festival of the Garo community.' },
  { id: 272, date: '2027-11-19', title: 'Bir Raghav Moran Divas', name: 'Bir Raghav Moran Divas', category: 'Restricted', type: 'Restricted', day: 'Friday', description: 'Day commemorating Bir Raghav Moran.' },
  { id: 273, date: '2027-11-24', title: 'Death Anniversary of Guru Teg Bahadur', name: 'Death Anniversary of Guru Teg Bahadur', category: 'Restricted', type: 'Restricted', day: 'Wednesday', description: 'Death anniversary of Sikh Guru Teg Bahadur.' },
  { id: 274, date: '2027-12-05', title: 'Sikpui Ruoi (Harvest Festival of Hmar community)', name: 'Sikpui Ruoi', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Harvest festival of the Hmar community.' },
  { id: 275, date: '2027-12-10', title: "Martyr's Day", name: "Martyr's Day", category: 'Restricted', type: 'Restricted', day: 'Friday', description: 'Day commemorating martyrs and their sacrifices.' },
  { id: 276, date: '2027-12-12', title: 'Gaan Ngai', name: 'Gaan Ngai', category: 'Restricted', type: 'Restricted', day: 'Sunday', description: 'Traditional festival of the Zeliangrong community.' },
  { id: 277, date: '2027-12-24', title: 'Christmas Eve', name: 'Christmas Eve', category: 'Restricted', type: 'Restricted', day: 'Friday', description: 'Christian observance on the eve of Christmas.' }
];

router.get('/holidays', (req, res) => {
  const requestedYear = req.query.year ? parseInt(req.query.year, 10) : null;

  const holidays2026 = [...OFFICIAL_GAD_HOLIDAYS_2026, ...getWeekendOffSaturdays(2026, 100)];
  const holidays2027 = [...OFFICIAL_GAD_HOLIDAYS_2027, ...getWeekendOffSaturdays(2027, 300)];

  let allHolidays = [];
  if (requestedYear === 2026) {
    allHolidays = holidays2026;
  } else if (requestedYear === 2027) {
    allHolidays = holidays2027;
  } else {
    allHolidays = [...holidays2026, ...holidays2027];
  }

  res.json({
    success: true,
    year: requestedYear || 'ALL',
    count: allHolidays.length,
    holidays: allHolidays
  });
});

router.get('/holidays/pdf', (req, res) => {
  const requestedYear = req.query.year ? parseInt(req.query.year, 10) : new Date().getFullYear();
  const rootDir = path.resolve(__dirname, '../..');
  const seedsDir = path.resolve(__dirname, '../seeds');
  const pdf2027 = [path.join(rootDir, 'Holiday List 2027.pdf'), path.join(seedsDir, 'Holiday List 2027.pdf')].find(p => fs.existsSync(p));
  const pdf2026 = [path.join(rootDir, 'Holiday List , 2026.pdf'), path.join(seedsDir, 'Holiday List , 2026.pdf')].find(p => fs.existsSync(p));

  const targetPath = requestedYear === 2027 && pdf2027
    ? pdf2027
    : (pdf2026 || pdf2027);

  if (!targetPath || !fs.existsSync(targetPath)) {
    return res.status(404).json({ success: false, error: 'Official holiday PDF not found' });
  }

  const downloadName = requestedYear === 2027
    ? 'Assam_GAD_Holiday_List_2027.pdf'
    : 'Assam_GAD_Holiday_List_2026.pdf';

  res.download(targetPath, downloadName);
});

// ==========================================
// 9B. FESTIVAL CELEBRATION LEADERBOARD & SCORES
// ==========================================
router.get('/celebrations/scores', async (req, res) => {
  try {
    const slug = String(req.query.slug || 'christmas-2026').trim();
    const scores = await db.prepare(`
      SELECT id, holiday_slug, player_name, department, score, created_at
      FROM celebration_scores
      WHERE holiday_slug = ?
      ORDER BY score DESC, created_at ASC
      LIMIT 20
    `).all(slug);

    res.json({ success: true, slug, scores });
  } catch (err) {
    console.error('Celebration scores fetch error:', err);
    res.status(500).json({ success: false, error: 'Failed to load celebration leaderboard' });
  }
});

router.post('/celebrations/scores', async (req, res) => {
  try {
    const holiday_slug = String(req.body.holiday_slug || 'christmas-2026').trim();
    const player_name = String(req.body.player_name || '').trim().slice(0, 60);
    const department = String(req.body.department || '').trim().slice(0, 60);
    const score = Number.isFinite(Number(req.body.score)) ? Math.max(0, Math.min(99999, Math.floor(Number(req.body.score)))) : 0;

    if (!player_name) {
      return res.status(400).json({ success: false, error: 'Player name is required to record score' });
    }

    await db.prepare(`
      INSERT INTO celebration_scores (holiday_slug, player_name, department, score)
      VALUES (?, ?, ?, ?)
    `).run(holiday_slug, player_name, department, score);

    const scores = await db.prepare(`
      SELECT id, holiday_slug, player_name, department, score, created_at
      FROM celebration_scores
      WHERE holiday_slug = ?
      ORDER BY score DESC, created_at ASC
      LIMIT 20
    `).all(holiday_slug);

    res.json({ success: true, slug: holiday_slug, scores });
  } catch (err) {
    console.error('Celebration score submit error:', err);
    res.status(500).json({ success: false, error: 'Failed to save celebration score' });
  }
});
// ==========================================
// 10. ASSAC ENTERPRISE NEURAL AI (OPEN WEBUI)
// ==========================================
router.get('/ai/models', (req, res) => aiController.getModels(req, res));
router.get('/ai/status', (req, res) => aiController.getStatus(req, res));
router.post('/ai/chat', (req, res) => aiController.chatCompletion(req, res));
router.post('/ai/image', (req, res) => aiController.generateImage(req, res));
router.post('/ai/presentation', (req, res) => aiController.generatePresentation(req, res));

// ==========================================
// 11. INTRANET FILE TRANSFER (3-DIGIT KEY / 24-HOUR BUFFER / 1.0 TB STORAGE)
// ==========================================
router.post('/transfers/upload', uploadTransfer.single('file'), (req, res) => fileTransferController.uploadFile(req, res));
router.get('/transfers/active', (req, res) => fileTransferController.getActiveTransfers(req, res));
router.post('/transfers/cleanup', (req, res) => fileTransferController.triggerCleanup(req, res));
router.get('/transfers/:key', (req, res) => fileTransferController.getTransferInfo(req, res));
router.get('/transfers/:key/download', (req, res) => fileTransferController.downloadFile(req, res));
router.delete('/transfers/:key', (req, res) => fileTransferController.deleteTransfer(req, res));

module.exports = router;
