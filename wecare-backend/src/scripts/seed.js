require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/database');
const User = require('../models/User');
const Member = require('../models/Member');
const Consultation = require('../models/Consultation');
const LOA = require('../models/LOA');
const SOA = require('../models/SOA');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const Settings = require('../models/Settings');

const hash = (password) => bcrypt.hash(password, 10);

const buildMember = ({ id, employeeId, name, department, age, gender, civilStatus, dateHired, status, approvalStatus, approvedBy, approvedAt, dependents, email, phone }) => ({
  _id: id,
  employeeId,
  name,
  department,
  age,
  gender,
  civilStatus,
  dateHired,
  status,
  email,
  phone,
  active: true,
  approvalStatus,
  approvedBy: approvalStatus === 'Approved' ? approvedBy : null,
  approvedAt: approvalStatus === 'Approved' ? approvedAt : null,
  dependents,
});

const seed = async () => {
  await connectDB();
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();

  if (collections.length > 0) {
    console.log('Dropping existing MongoDB database...');
    await db.dropDatabase();
  }

  console.log('Seeding MongoDB with realistic WeCare demo data...');

  const departments = [
    'College of Nursing', 'College of Engineering', 'College of Arts & Sciences', 'College of Business',
    'Registrar Office', 'Maintenance Services', 'College of Education', 'Human Resources', 'Research & Development',
    'Finance Office', 'Quality Assurance', 'Laboratory Services', 'IT Support', 'Security Services', 'Alumni Office',
    'Planning Office', 'Marketing Office', 'Physical Education', 'Communications', 'Academic Services', 'Library Services',
    'Student Affairs', 'Admissions Office', 'Facilities Management', 'College of Criminology', 'Health Services',
    'Administrative Services', 'Sports Office', 'Student Development', 'Community Engagement'
  ];

  const firstNames = [
    'Juan', 'Mark', 'Ana', 'Roberto', 'Jennifer', 'Eduardo', 'Gerardo', 'Rowena', 'Antonio', 'Grace',
    'Fernando', 'Sheila', 'Dennis', 'Joanna', 'Ricardo', 'Michelle', 'Patrick', 'Vanessa', 'Carlos', 'Jasmine',
    'Ronald', 'Lea', 'Arnel', 'Kristine', 'Gerald', 'Christopher', 'Jose', 'Fiona', 'Erwin', 'Liza',
    'Noel', 'Carla', 'Ronaldo', 'Theresa', 'Nestor', 'Ramon', 'Melanie', 'Angela', 'Sofia', 'Daniel',
    'Maria', 'Liza', 'Paulo', 'Andrea', 'Hector', 'Eileen', 'Dennis', 'Monica', 'Eric', 'Rhea'
  ];

  const lastNames = [
    'Dela Cruz', 'Reyes', 'Bautista', 'Santos', 'Cruz', 'Villanueva', 'Mendoza', 'Castillo', 'Lacsamana', 'Manalo',
    'Ocampo', 'Buenaventura', 'Baluyot', 'Velasco', 'Cabrera', 'Gutierrez', 'Torres', 'Mercado', 'Hernandez', 'Libunao',
    'Morales', 'Aquino', 'Delos Reyes', 'Pascual', 'Flores', 'Diaz', 'Magpayo', 'Sotto', 'Tan', 'Gomez',
    'Santos', 'Mendoza', 'Cruz', 'Aguinaldo', 'Ramos', 'Salazar', 'Rizal', 'Cabrera', 'De Guzman', 'Lopez',
    'Garcia', 'Fernandez', 'Rodriguez', 'Martinez', 'Gonzales', 'Mercado', 'Tañada', 'Cayetano', 'Buendia', 'Pineda'
  ];

  const dependentFirstNames = [
    'Rosa', 'Carlo', 'Angela', 'Helena', 'Paolo', 'Sofia', 'Elena', 'Lucas', 'Martin', 'Leah',
    'Ivy', 'Miguel', 'Rhea', 'Maricel', 'Ysabel', 'Lourdes', 'Anna', 'Elaine', 'Martha', 'Ian',
    'Myla', 'Nina', 'Rene', 'Lia', 'Teresa', 'Leila', 'Mark', 'Maya', 'Gloria', 'Julie',
    'Kate', 'Nico', 'Jessa', 'Aaron', 'Mika', 'Diane', 'Justin', 'Camille', 'Noel', 'Bryan'
  ];

  const dependentLastNames = ['Dela Cruz', 'Reyes', 'Bautista', 'Santos', 'Cruz', 'Villanueva', 'Mendoza', 'Castillo', 'Lacsamana', 'Manalo'];

  let dependentIdCounter = 1;
  const approvalStatusMap = (index) => index % 10 === 0 ? 'Pending' : 'Approved';
  const approvalDate = (index) => new Date(`2024-${String(1 + (index % 12)).padStart(2, '0')}-${String(2 + (index % 26)).padStart(2, '0')}`);
  const sampleUsernameMap = {
    M001: 'j.delacruz',
    M002: 'm.reyes',
    M005: 'j.cruz',
    M010: 'g.manalo',
  };

  const members = Array.from({ length: 200 }, (_, index) => {
    const firstName = firstNames[index % firstNames.length];
    const lastName = lastNames[(index + 7) % lastNames.length];
    const gender = index % 2 === 0 ? 'Male' : 'Female';
    const civilStatus = (index % 4 === 0 || index % 5 === 0) ? 'Married' : 'Single';
    const dateHiredYear = 2002 + Math.min(Math.floor(index / 8), 22);
    const dateHiredMonth = 1 + (index % 12);
    const dateHiredDay = 1 + (index % 28);
    const dateHired = `${dateHiredYear}-${String(dateHiredMonth).padStart(2, '0')}-${String(dateHiredDay).padStart(2, '0')}`;
    const age = 26 + (index % 35);
    const status = dateHiredYear > 2021 ? 'Contractual' : 'Permanent';
    const approvalStatus = approvalStatusMap(index);
    const dependentsCount = civilStatus === 'Married'
      ? [1, 2, 2, 3, 4][index % 5]
      : [0, 0, 1, 1, 2][index % 5];
    const dependents = [];

    if (civilStatus === 'Married' && dependentsCount > 0) {
      dependents.push({
        _id: `D${String(dependentIdCounter++).padStart(3, '0')}`,
        name: `${dependentFirstNames[(index + 3) % dependentFirstNames.length]} ${lastName}`,
        relationship: 'Spouse',
        age: age - 3,
      });
    }

    for (let dep = dependents.length; dep < dependentsCount; dep += 1) {
      dependents.push({
        _id: `D${String(dependentIdCounter++).padStart(3, '0')}`,
        name: `${dependentFirstNames[(index + dep + 5) % dependentFirstNames.length]} ${lastName}`,
        relationship: dep === 0 && civilStatus === 'Single' ? 'Parent' : 'Child',
        age: dep === 0 && civilStatus === 'Single' ? age + 20 : 1 + (dep * 3) + (index % 10),
      });
    }

    return buildMember({
      id: `M${String(index + 1).padStart(3, '0')}`,
      employeeId: `2024-${String(index + 1).padStart(3, '0')}`,
      name: `${firstName} ${lastName}`,
      department: departments[index % departments.length],
      age,
      gender,
      civilStatus,
      dateHired,
      status,
      approvalStatus,
      approvedBy: approvalStatus === 'Approved' ? 'Maria Santos' : null,
      approvedAt: approvalStatus === 'Approved' ? approvalDate(index) : null,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase().replace(/\s+/g, '')}${index + 1}@wup.edu.ph`,
      phone: `0917-555-${String(1000 + index).slice(-4)}`,
      dependents,
    });
  });

  const adminUsers = [
    { _id: 'U001', name: 'IT Administrator', username: 'admin', email: 'it@wup.edu.ph', password: await hash('admin123'), role: 'admin', active: true },
    { _id: 'U002', name: 'Maria Santos', username: 'coordinator', email: 'maria.santos@wup.edu.ph', password: await hash('coord123'), role: 'coordinator', active: true },
    { _id: 'U003', name: 'Dr. Vibelle Reyes', username: 'director', email: 'vreyes@wup.edu.ph', password: await hash('director123'), role: 'director', active: true },
  ];

  const memberUsers = await Promise.all(members.map(async (member, index) => {
    const sampleUsernameMap = {
      M001: 'j.delacruz',
      M002: 'm.reyes',
      M005: 'j.cruz',
      M010: 'g.manalo',
    };
    const username = sampleUsernameMap[member._id] || member.name.toLowerCase().replace(/[^a-z0-9._-]+/g, '.').replace(/(^\.|\.$)+/g, '');
    return {
      _id: `U${String(index + 4).padStart(3, '0')}`,
      name: member.name,
      username,
      email: member.email,
      password: await hash('member123'),
      role: 'member',
      active: true,
      memberId: member._id,
    };
  }));

  const users = [...adminUsers, ...memberUsers];

  const settings = {
    coverageLimit: 150000,
    memberConsultLimit: 24,
    dependentConsultLimit: 4,
    loaValidityDays: 7,
    lowBalanceThreshold: 30000,
    programYearStart: 'January',
    orgName: 'Wesleyan University — Philippines',
    primaryContact: 'Maria Santos',
    primaryEmail: 'wecare@wup.edu.ph',
    requireMFA: false,
    autoLogout: true,
    strongPasswords: true,
    auditAllActions: true,
  };

  const consultationScenarios = [
    { patientType: 'Consultation', chiefComplaints: 'Routine check-up and blood pressure monitoring', peFindings: 'BP 138/88, no acute distress', plan: 'CBC, lipid panel, lifestyle counseling', diagnosis: 'Controlled hypertension', physician: 'Dr. R. Garcia' },
    { patientType: 'Outpatient', chiefComplaints: 'Cough, sore throat, low-grade fever', peFindings: 'Pharynx erythematous, lungs clear', plan: 'CBC, urinalysis, start antibiotics if needed', diagnosis: 'Acute pharyngitis', physician: 'Dr. A. Mendoza' },
    { patientType: 'Consultation', chiefComplaints: 'Frequent headaches and blurred vision', peFindings: 'BP 150/95, funduscopic exam normal', plan: 'Eye exam referral, antihypertensive review', diagnosis: 'Hypertension', physician: 'Dr. L. Rivera' },
    { patientType: 'Emergency', chiefComplaints: 'Abdominal pain with nausea', peFindings: 'Tenderness RLQ, guarding present', plan: 'CBC, abdominal ultrasound, surgery consult', diagnosis: 'Acute abdominal pain', physician: 'Dr. E. Cruz' },
    { patientType: 'Consultation', chiefComplaints: 'General fatigue and weakness', peFindings: 'Pale conjunctiva, normal vitals', plan: 'CBC, iron studies', diagnosis: 'Suspected iron deficiency anemia', physician: 'Dr. R. Garcia' },
    { patientType: 'Consultation', chiefComplaints: 'Shortness of breath with activity', peFindings: 'Wheezing bilaterally', plan: 'Spirometry, chest X-ray', diagnosis: 'Bronchial asthma', physician: 'Dr. A. Mendoza' },
    { patientType: 'Outpatient', chiefComplaints: 'Lower back pain after lifting boxes', peFindings: 'Muscle tenderness, decreased lumbar flexion', plan: 'Analgesics, physiotherapy referral', diagnosis: 'Mechanical low back pain', physician: 'Dr. E. Cruz' },
    { patientType: 'Consultation', chiefComplaints: 'Dizziness and palpitations', peFindings: 'Pulse 102, irregular rhythm', plan: 'ECG, electrolytes', diagnosis: 'Atrial fibrillation suspicion', physician: 'Dr. L. Rivera' },
    { patientType: 'Consultation', chiefComplaints: 'Frequent urination and thirst', peFindings: 'BMI 28, otherwise normal', plan: 'Fasting glucose, urinalysis', diagnosis: 'Type 2 diabetes monitoring', physician: 'Dr. A. Mendoza' },
    { patientType: 'Outpatient', chiefComplaints: 'Rash and itching on arms', peFindings: 'Erythematous macules', plan: 'Allergy testing, topical steroid', diagnosis: 'Contact dermatitis', physician: 'Dr. R. Garcia' },
  ];

  const hospitals = ['WUP-H', 'Premiere Medical Center', 'Mabuhay Clinic', 'St. Luke’s Medical Center', 'City General Hospital'];
  const soaDoctors = ['Dr. R. Garcia', 'Dr. A. Mendoza', 'Dr. L. Rivera', 'Dr. E. Cruz', 'Dr. V. Santos'];

  const consultations = [];
  let consultIndex = 284;

  for (let memberIndex = 0; memberIndex < members.length; memberIndex += 1) {
    const member = members[memberIndex];
    const visits = 1 + (memberIndex % 3);

    for (let visit = 0; visit < visits; visit += 1) {
      const scenario = consultationScenarios[(memberIndex + visit) % consultationScenarios.length];
      const useDependent = member.dependents.length > 0 && visit % 3 === 1;
      const dependentId = useDependent ? member.dependents[visit % member.dependents.length]._id : null;
      const serialNo = String(consultIndex).padStart(6, '0');
      const status = visit === 0 ? 'Completed' : visit === 1 ? 'Approved' : 'Pending';
      const upload = status !== 'Pending';
      const approvedBy = status === 'Pending' ? null : 'Dr. Vibelle Reyes';
      const approvedAt = status === 'Pending' ? null : new Date(`2026-${String(3 + ((memberIndex + visit) % 6)).padStart(2, '0')}-${String(5 + visit * 3).padStart(2, '0')}`);
      const date = `2026-${String(3 + ((memberIndex + visit) % 6)).padStart(2, '0')}-${String(4 + visit * 5).padStart(2, '0')}`;

      consultations.push({
        _id: `C-${serialNo}`,
        serialNo,
        memberId: member._id,
        dependentId,
        date,
        patientType: scenario.patientType,
        chiefComplaints: scenario.chiefComplaints,
        peFindings: scenario.peFindings,
        plan: scenario.plan,
        diagnosis: scenario.diagnosis,
        physician: scenario.physician,
        status,
        documentUploaded: upload,
        documentName: upload ? `consult_${serialNo}.pdf` : null,
        requestedBy: 'Maria Santos',
        approvedBy,
        approvedAt,
      });

      consultIndex += 1;
    }
  }

  const loas = [];
  let loaIndex = 5049;
  const soaCandidates = [];

  consultations.forEach((consult, index) => {
    if (index % 2 === 0 && consult.status !== 'Pending') {
      const serialNo = String(loaIndex).padStart(6, '0');
      const status = index % 5 === 0 ? 'Used' : index % 5 === 1 ? 'Approved' : index % 5 === 2 ? 'Pending' : index % 5 === 3 ? 'Rejected' : 'Used';
      const dateIssued = `2026-${String(3 + (index % 6)).padStart(2, '0')}-${String(2 + (index % 7)).padStart(2, '0')}`;
      const procedures = index % 3 === 0 ? 'CBC, Urinalysis, X-ray' : index % 3 === 1 ? 'Chest X-ray, ECG' : 'Ultrasound, CBC, Lipid panel';
      const approvedAmount = status === 'Used' ? 3000 + (index * 12) : 1800 + (index * 25);
      const loa = {
        _id: `L-${serialNo}`,
        serialNo,
        consultationId: consult._id,
        memberId: consult.memberId,
        hospital: hospitals[index % hospitals.length],
        procedures,
        approvedAmount,
        requestingDoctor: soaDoctors[index % soaDoctors.length],
        clinicalImpression: consult.diagnosis,
        rbPerDay: status === 'Used' ? '1500' : '',
        mbl: String(approvedAmount),
        status,
        dateIssued,
        validity: 7,
        approvedBy: status === 'Pending' ? null : 'Dr. Vibelle Reyes',
        approvedAt: status === 'Pending' ? null : new Date(dateIssued),
      };
      if (status === 'Used') {
        loa.visitDate = dateIssued;
        loa.doctorSeen = soaDoctors[(index + 1) % soaDoctors.length];
        loa.visitNotes = 'Procedure completed and documentation submitted.';
      }
      loas.push(loa);
      if (status === 'Used' || status === 'Approved') soaCandidates.push(loa);
      loaIndex += 1;
    }
  });

  const soas = [];
  soaCandidates.slice(0, 35).forEach((loa, index) => {
    const dateUploaded = new Date(`2026-${String(3 + (index % 6)).padStart(2, '0')}-${String(4 + (index % 7)).padStart(2, '0')}`);
    const lab = 520 + (index * 18);
    const xray = loa.procedures.includes('X-ray') ? 1800 : 0;
    const meds = 620 + (index * 15);
    const professionalFee = 450;
    const others = loa.procedures.includes('Ultrasound') ? 700 : 250;
    const total = lab + xray + meds + professionalFee + others;

    soas.push({
      _id: `S${String(index + 1).padStart(3, '0')}`,
      loaId: loa._id,
      memberId: loa.memberId,
      dateUploaded: dateUploaded.toISOString().split('T')[0],
      laboratory: lab,
      xray,
      medicines: meds,
      professionalFee,
      others,
      total,
      remarks: index % 4 === 0 ? 'Complete itemization submitted' : 'SOA under review, pending supporting receipts',
      status: index % 4 === 0 ? 'Reviewed' : 'Pending',
      uploadedBy: 'Maria Santos',
      uploadedAt: dateUploaded,
      reviewedBy: index % 4 === 0 ? 'Dr. Vibelle Reyes' : null,
      reviewedAt: index % 4 === 0 ? new Date(dateUploaded.getTime() + 86400000) : null,
      lineItems: [
        { category: 'Laboratory', description: 'CBC WITH APC', doctor: soaDoctors[index % soaDoctors.length], qty: 1, unitPrice: lab, discount: 0 },
        ...(xray > 0 ? [{ category: 'Diagnostic Imaging', description: 'Chest X-ray', doctor: soaDoctors[index % soaDoctors.length], qty: 1, unitPrice: xray, discount: 0 }] : []),
        { category: 'Drugs & Medicines', description: 'Antibiotics and supportive medicines', doctor: soaDoctors[index % soaDoctors.length], qty: 1, unitPrice: meds, discount: 0 },
        { category: 'Professional Fees', description: 'Physician fees', doctor: soaDoctors[index % soaDoctors.length], qty: 1, unitPrice: professionalFee, discount: 0 },
        { category: 'Others', description: loa.procedures.includes('Ultrasound') ? 'Ultrasound technical fee' : 'Medical supplies', doctor: soaDoctors[index % soaDoctors.length], qty: 1, unitPrice: others, discount: 0 },
      ],
      documents: index % 4 === 0 ? [{ _id: `DOC${String(index + 1).padStart(3, '0')}`, fileName: `soa_${String(index + 1).padStart(3, '0')}.pdf`, fileType: 'application/pdf', fileSize: 204800, description: 'Uploaded statement of account document', data: '' }] : [],
      incompleteItems: index % 4 === 0 ? [] : [{ description: 'Missing pharmacy receipt', reason: 'Pharmacy receipt not yet submitted' }],
    });
  });

  const notifications = [];
  const notificationTemplates = [
    { title: 'New Consultation Approved', message: 'A consultation request has been approved and is ready for follow-up.', type: 'success' },
    { title: 'LOA Issued', message: 'A letter of authority has been issued for your recent consultation.', type: 'info' },
    { title: 'SOA Reviewed', message: 'Statement of Account has been reviewed and updated.', type: 'success' },
    { title: 'Pending LOA', message: 'One of your LOA requests is pending approval.', type: 'warning' },
    { title: 'Audit Alert', message: 'A security review entry was recorded for your account.', type: 'info' },
  ];

  const userIds = users.map((user) => user._id);
  notificationTemplates.forEach((template, index) => {
    notifications.push({
      _id: `N${String(index + 1).padStart(3, '0')}`,
      userId: userIds[index % userIds.length],
      title: template.title,
      message: template.message,
      type: template.type,
      read: index % 3 === 0,
    });
  });

  const auditLogs = [
    { _id: 'A001', userId: 'U001', user: 'IT Administrator', role: 'admin', action: 'Seed', description: 'Database reset and seeded with demo records.', ip: '127.0.0.1' },
    { _id: 'A002', userId: 'U002', user: 'Maria Santos', role: 'coordinator', action: 'Approve Consultation', description: 'Approved consultation request for member M001.', ip: '127.0.0.1' },
    { _id: 'A003', userId: 'U003', user: 'Dr. Vibelle Reyes', role: 'director', action: 'Review SOA', description: 'Reviewed statement of account for a recent LOA.', ip: '127.0.0.1' },
    { _id: 'A004', userId: 'U002', user: 'Maria Santos', role: 'coordinator', action: 'Create LOA', description: 'Created LOA records for approved consultations.', ip: '127.0.0.1' },
    { _id: 'A005', userId: 'U004', user: 'Juan Dela Cruz', role: 'member', action: 'Submit Consultation', description: 'Submitted consultation request for member M001.', ip: '127.0.0.1' },
    { _id: 'A006', userId: 'U005', user: 'Mark Reyes', role: 'member', action: 'Upload Document', description: 'Uploaded supporting consultation document.', ip: '127.0.0.1' },
    { _id: 'A007', userId: 'U009', user: 'Jennifer Cruz', role: 'member', action: 'Receive Notification', description: 'Received notification about LOA approval.', ip: '127.0.0.1' },
    { _id: 'A008', userId: 'U014', user: 'Grace Manalo', role: 'member', action: 'Upload SOA', description: 'Uploaded SOA for a recently approved LOA.', ip: '127.0.0.1' },
  ];

  await Settings.create(settings);
  await Member.insertMany(members);
  await User.insertMany(users);
  await Consultation.insertMany(consultations);
  await LOA.insertMany(loas);
  await SOA.insertMany(soas);
  await Notification.insertMany(notifications);
  await AuditLog.insertMany(auditLogs);

  console.log('✓ Completed inserting realistic seed data.');
};

module.exports = seed;

if (require.main === module) {
  seed().catch((error) => {
    console.error('Seed failure:', error);
    process.exit(1);
  });
}
