import {
  initialMembers,
  initialConsultations,
  initialLOAs,
  initialSOAs,
  initialSystemUsers,
  initialAuditLogs,
  initialSettings,
} from '../data/seedData.js';

// ─── Storage helpers ──────────────────────────────────────────────────────────
const getAll = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) || []; }
  catch { return []; }
};
const setAll = (key, val) => localStorage.setItem(key, JSON.stringify(val));
const getCurrentUser = () => {
  try { return JSON.parse(localStorage.getItem('wecare_user')); }
  catch { return null; }
};
const generateId = (prefix = '') =>
  `${prefix}${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const generateSerialNo = (items, field = 'serialNo') => {
  const nums = items
    .map(i => parseInt(i[field] || '0', 10))
    .filter(n => !isNaN(n));
  const next = nums.length ? Math.max(...nums) + 1 : 1;
  return String(next).padStart(6, '0');
};

const addAudit = (action, description) => {
  const cu = getCurrentUser();
  const logs = getAll('wecare_audit');
  logs.unshift({
    id: generateId('A'),
    timestamp: new Date().toISOString(),
    user: cu?.name || 'System',
    role: cu?.role || 'system',
    action,
    description,
    ip: 'localhost',
  });
  setAll('wecare_audit', logs.slice(0, 1000));
};

// ─── Seed on first load ───────────────────────────────────────────────────────
if (!localStorage.getItem('wecare_initialized_v4')) {
  setAll('wecare_members', initialMembers);
  setAll('wecare_consultations', initialConsultations);
  setAll('wecare_loas', initialLOAs);
  setAll('wecare_soas', initialSOAs);
  setAll('wecare_users', initialSystemUsers);
  setAll('wecare_audit', initialAuditLogs);
  setAll('wecare_notifications', []);
  localStorage.setItem('wecare_settings', JSON.stringify(initialSettings));
  localStorage.setItem('wecare_initialized_v4', 'true');
}

// ─── Token helpers ────────────────────────────────────────────────────────────
let _token = localStorage.getItem('wecare_token');
const setToken = (t) => { _token = t; localStorage.setItem('wecare_token', t); };
const getToken = () => _token || localStorage.getItem('wecare_token');

// ─── API ──────────────────────────────────────────────────────────────────────
export const api = {

  // ── Auth ──────────────────────────────────────────────────────────────────
  login: async ({ usernameOrEmail, username: usernameAlt, password }) => {
    const identifier = usernameOrEmail || usernameAlt;
    const users = getAll('wecare_users');
    const user = users.find(
      u => (u.username === identifier || u.email === identifier)
        && u.password === password
    );
    if (!user) throw new Error('Invalid username or password.');
    if (!user.active) throw new Error('Your account is inactive. Contact the administrator.');

    if (user.role === 'member' && user.memberId) {
      const member = getAll('wecare_members').find(m => m.id === user.memberId);
      if (!member || member.approvalStatus !== 'Approved') {
        throw new Error('Your account is pending approval.');
      }
    }

    setAll('wecare_users', users.map(u =>
      u.id === user.id ? { ...u, lastLogin: new Date().toISOString() } : u
    ));

    const token = btoa(JSON.stringify({ userId: user.id, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }));
    addAudit('Login', `${user.name} signed in`);

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        email: user.email,
        username: user.username,
        memberId: user.memberId || null,
        photo: user.photo || null,
      },
    };
  },

  register: async (data) => {
    const {
      name, email, phone, employeeId, department, age, gender,
      civilStatus, dateHired, password, photo, dependents = [],
    } = data;

    // Auto-generate username from email prefix if not supplied by the form
    const username = (data.username || email.split('@')[0]).toLowerCase().replace(/[^a-z0-9._-]/g, '');

    const users = getAll('wecare_users');
    if (users.find(u => u.username === username)) throw new Error('Username already taken.');
    if (users.find(u => u.email === email)) throw new Error('Email already registered.');

    const members = getAll('wecare_members');
    if (members.find(m => m.employeeId === employeeId)) throw new Error('Employee ID already registered.');

    const memberId = generateId('M');
    const now = new Date().toISOString();

    const newMember = {
      id: memberId,
      employeeId,
      name,
      email,
      phone,
      department,
      age: parseInt(age) || null,
      gender,
      civilStatus,
      dateHired: dateHired || null,
      photo: photo || null,
      status: 'Permanent',
      active: true,
      approvalStatus: 'Pending',
      approvedBy: null,
      approvedAt: null,
      rejectionReason: null,
      dependents: dependents.map(d => ({ id: generateId('D'), ...d, age: parseInt(d.age) || null })),
      createdAt: now,
    };

    const newUser = {
      id: generateId('U'),
      name,
      username,
      email,
      password,
      role: 'member',
      active: true,
      memberId,
      photo: photo || null,
      lastLogin: null,
      createdAt: now,
    };

    setAll('wecare_members', [...members, newMember]);
    setAll('wecare_users', [...users, newUser]);
    addAudit('Create', `New member registration: ${name}`);
    return { success: true, message: 'Registration submitted. Awaiting coordinator approval.' };
  },

  changePassword: async ({ currentPassword, newPassword }) => {
    const cu = getCurrentUser();
    if (!cu) throw new Error('Not authenticated.');
    const users = getAll('wecare_users');
    const user = users.find(u => u.id === cu.id);
    if (!user) throw new Error('User not found.');
    if (user.password !== currentPassword) throw new Error('Current password is incorrect.');
    setAll('wecare_users', users.map(u => u.id === cu.id ? { ...u, password: newPassword } : u));
    addAudit('Update', `${cu.name} changed their password`);
    return { success: true };
  },

  updatePhoto: async (photo) => {
    const cu = getCurrentUser();
    if (!cu) throw new Error('Not authenticated.');
    setAll('wecare_users', getAll('wecare_users').map(u => u.id === cu.id ? { ...u, photo } : u));
    if (cu.memberId) {
      setAll('wecare_members', getAll('wecare_members').map(m => m.id === cu.memberId ? { ...m, photo } : m));
    }
    localStorage.setItem('wecare_user', JSON.stringify({ ...cu, photo }));
    return { success: true, photo };
  },

  // ── Members ────────────────────────────────────────────────────────────────
  getMembers: async () => getAll('wecare_members'),

  createMember: async (data) => {
    const { dependents = [], ...rest } = data;
    const cu = getCurrentUser();
    const memberId = generateId('M');
    const newMember = {
      id: memberId,
      ...rest,
      active: true,
      approvalStatus: 'Approved',
      approvedBy: cu?.name || null,
      approvedAt: new Date().toISOString(),
      dependents: dependents.map(d => ({ id: generateId('D'), ...d })),
      createdAt: new Date().toISOString(),
    };
    setAll('wecare_members', [...getAll('wecare_members'), newMember]);
    addAudit('Create', `Created member: ${newMember.name}`);
    return newMember;
  },

  updateMember: async (id, data) => {
    const { dependents, ...rest } = data;
    const members = getAll('wecare_members');
    const updated = members.map(m => {
      if (m.id !== id) return m;
      return {
        ...m,
        ...rest,
        dependents: dependents != null
          ? dependents.map(d => ({ id: d.id || generateId('D'), ...d }))
          : m.dependents,
        updatedAt: new Date().toISOString(),
      };
    });
    setAll('wecare_members', updated);
    addAudit('Update', `Updated member: ${id}`);
    return updated.find(m => m.id === id);
  },

  deleteMember: async (id) => {
    setAll('wecare_members', getAll('wecare_members').filter(m => m.id !== id));
    addAudit('Delete', `Deleted member: ${id}`);
    return { success: true };
  },

  approveMember: async (id) => {
    const cu = getCurrentUser();
    const members = getAll('wecare_members');
    const member = members.find(m => m.id === id);
    if (!member) throw new Error('Member not found.');

    const now = new Date().toISOString();
    const updated = members.map(m =>
      m.id === id ? { ...m, approvalStatus: 'Approved', approvedBy: cu?.name || 'System', approvedAt: now } : m
    );
    setAll('wecare_members', updated);

    const users = getAll('wecare_users');
    if (!users.find(u => u.memberId === id)) {
      const nameParts = member.name.trim().split(/\s+/);
      const baseUsername = (nameParts[0][0] + nameParts[nameParts.length - 1])
        .toLowerCase().replace(/[^a-z0-9]/g, '');
      setAll('wecare_users', [...users, {
        id: generateId('U'),
        name: member.name,
        username: baseUsername,
        email: member.email,
        password: 'member123',
        role: 'member',
        active: true,
        memberId: id,
        photo: member.photo || null,
        lastLogin: null,
        createdAt: now,
      }]);
    }

    addAudit('Approve', `Approved member registration: ${member.name}`);
    return updated.find(m => m.id === id);
  },

  rejectMember: async (id, reason) => {
    const members = getAll('wecare_members');
    const member = members.find(m => m.id === id);
    const updated = members.map(m =>
      m.id === id ? { ...m, approvalStatus: 'Rejected', rejectionReason: reason || null } : m
    );
    setAll('wecare_members', updated);
    addAudit('Reject', `Rejected member: ${member?.name || id}. Reason: ${reason}`);
    return updated.find(m => m.id === id);
  },

  // ── Consultations ──────────────────────────────────────────────────────────
  getConsultations: async () => getAll('wecare_consultations'),

  createConsultation: async (data) => {
    const consultations = getAll('wecare_consultations');
    const serialNo = generateSerialNo(consultations, 'serialNo');
    const id = `C-${serialNo}`;
    const newItem = {
      id,
      serialNo,
      ...data,
      status: 'Pending',
      documentUploaded: false,
      documentName: null,
      createdAt: new Date().toISOString(),
    };
    setAll('wecare_consultations', [...consultations, newItem]);
    addAudit('Create', `Created consultation ${id}`);
    return newItem;
  },

  updateConsultation: async (id, data) => {
    const items = getAll('wecare_consultations');
    const updated = items.map(c =>
      c.id === id ? { ...c, ...data, updatedAt: new Date().toISOString() } : c
    );
    setAll('wecare_consultations', updated);
    addAudit('Update', `Updated consultation ${id}`);
    return updated.find(c => c.id === id);
  },

  deleteConsultation: async (id) => {
    setAll('wecare_consultations', getAll('wecare_consultations').filter(c => c.id !== id));
    addAudit('Delete', `Deleted consultation ${id}`);
    return { success: true };
  },

  // ── LOAs ───────────────────────────────────────────────────────────────────
  getLoas: async () => getAll('wecare_loas'),

  createLoa: async (data) => {
    const loas = getAll('wecare_loas');
    const serialNo = generateSerialNo(loas, 'serialNo');
    const id = `L-${serialNo}`;
    const newItem = {
      id,
      serialNo,
      ...data,
      status: 'Pending',
      dateIssued: data.dateIssued || new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
    };
    setAll('wecare_loas', [...loas, newItem]);
    addAudit('Create', `Created LOA ${id}`);
    return newItem;
  },

  updateLoa: async (id, data) => {
    const items = getAll('wecare_loas');
    const updated = items.map(l =>
      l.id === id ? { ...l, ...data, updatedAt: new Date().toISOString() } : l
    );
    setAll('wecare_loas', updated);
    return updated.find(l => l.id === id);
  },

  approveLoa: async (id) => {
    const cu = getCurrentUser();
    const items = getAll('wecare_loas');
    const updated = items.map(l =>
      l.id === id
        ? { ...l, status: 'Approved', approvedBy: cu?.name || 'System', approvedAt: new Date().toISOString() }
        : l
    );
    setAll('wecare_loas', updated);
    addAudit('Approve', `Approved LOA ${id}`);
    return updated.find(l => l.id === id);
  },

  rejectLoa: async (id, reason) => {
    const cu = getCurrentUser();
    const items = getAll('wecare_loas');
    const updated = items.map(l =>
      l.id === id
        ? { ...l, status: 'Rejected', rejectionReason: reason || null, approvedBy: cu?.name, approvedAt: new Date().toISOString() }
        : l
    );
    setAll('wecare_loas', updated);
    addAudit('Reject', `Rejected LOA ${id}`);
    return updated.find(l => l.id === id);
  },

  recordLoaVisit: async (id, data) => {
    const cu = getCurrentUser();
    const items = getAll('wecare_loas');
    const updated = items.map(l =>
      l.id === id
        ? { ...l, status: 'Used', ...data, visitRecordedBy: cu?.name, visitRecordedAt: new Date().toISOString() }
        : l
    );
    setAll('wecare_loas', updated);
    addAudit('Update', `Recorded visit for LOA ${id}`);
    return updated.find(l => l.id === id);
  },

  // ── SOAs ───────────────────────────────────────────────────────────────────
  getSoas: async () => getAll('wecare_soas'),

  createSoa: async (data) => {
    const { documents = [], fileDescriptions = [], lineItems = [], ...rest } = data;
    const cu = getCurrentUser();
    const netAmount = (i) =>
      Math.max(0, (Number(i.qty) || 0) * (Number(i.unitPrice) || 0) - (Number(i.discount) || 0));
    const byCategory = (cat) =>
      lineItems.filter(i => i.category === cat).reduce((s, i) => s + netAmount(i), 0);
    const laboratory      = byCategory('Laboratory');
    const xray            = byCategory('Diagnostic Imaging');
    const medicines       = byCategory('Drugs & Medicines');
    const professionalFee = byCategory('Professional Fee');
    const others          = byCategory('Room & Board') + byCategory('Supplies') +
                            byCategory('Emergency Room') + byCategory('Miscellaneous');
    const total           = laboratory + xray + medicines + professionalFee + others;
    const newItem = {
      id: generateId('S'),
      ...rest,
      laboratory,
      xray,
      medicines,
      professionalFee,
      others,
      total,
      lineItems,
      status: 'Pending',
      uploadedAt: new Date().toISOString(),
      uploadedBy: cu?.name || null,
      reviewedBy: null,
      reviewedAt: null,
      incompleteItems: rest.incompleteItems || [],
      documents: documents.map((doc, i) => ({
        id: generateId('SD'),
        fileName: doc.name || doc.fileName,
        fileType: doc.fileType || doc.type,
        fileSize: doc.fileSize || doc.size || null,
        description: fileDescriptions[i] || '',
        data: doc.data || null,
        createdAt: new Date().toISOString(),
      })),
    };
    setAll('wecare_soas', [...getAll('wecare_soas'), newItem]);
    addAudit('Create', `Created SOA ${newItem.id}`);
    return newItem;
  },

  reviewSoa: async (id) => {
    const cu = getCurrentUser();
    const items = getAll('wecare_soas');
    const updated = items.map(s =>
      s.id === id
        ? { ...s, status: 'Reviewed', reviewedBy: cu?.name || 'System', reviewedAt: new Date().toISOString() }
        : s
    );
    setAll('wecare_soas', updated);
    addAudit('Approve', `Reviewed SOA ${id}`);
    return updated.find(s => s.id === id);
  },

  rejectSoa: async (id) => {
    const cu = getCurrentUser();
    const items = getAll('wecare_soas');
    const updated = items.map(s =>
      s.id === id
        ? { ...s, status: 'Rejected', reviewedBy: cu?.name, reviewedAt: new Date().toISOString() }
        : s
    );
    setAll('wecare_soas', updated);
    addAudit('Reject', `Rejected SOA ${id}`);
    return updated.find(s => s.id === id);
  },

  // ── Users ──────────────────────────────────────────────────────────────────
  getUsers: async () =>
    getAll('wecare_users').map(({ password, ...u }) => u),

  createUser: async (data) => {
    const newUser = {
      id: generateId('U'),
      ...data,
      active: true,
      lastLogin: null,
      createdAt: new Date().toISOString(),
    };
    setAll('wecare_users', [...getAll('wecare_users'), newUser]);
    addAudit('Create', `Created user: ${newUser.name}`);
    const { password, ...safe } = newUser;
    return safe;
  },

  updateUser: async (id, data) => {
    const users = getAll('wecare_users');
    const { password: newPwd, ...fields } = data;
    const updated = users.map(u => {
      if (u.id !== id) return u;
      return newPwd ? { ...u, ...fields, password: newPwd } : { ...u, ...fields };
    });
    setAll('wecare_users', updated);
    addAudit('Update', `Updated user: ${id}`);
    const { password, ...safe } = updated.find(u => u.id === id);
    return safe;
  },

  deleteUser: async (id) => {
    setAll('wecare_users', getAll('wecare_users').filter(u => u.id !== id));
    addAudit('Delete', `Deleted user: ${id}`);
    return { success: true };
  },

  // ── Settings ───────────────────────────────────────────────────────────────
  getSettings: async () => {
    try {
      return JSON.parse(localStorage.getItem('wecare_settings')) || initialSettings;
    } catch {
      return initialSettings;
    }
  },

  updateSettings: async (data) => {
    localStorage.setItem('wecare_settings', JSON.stringify(data));
    addAudit('Update', 'Updated system settings');
    return data;
  },

  // ── Notifications ──────────────────────────────────────────────────────────
  getNotifications: async () => {
    const cu = getCurrentUser();
    if (!cu) return [];
    return getAll('wecare_notifications')
      .filter(n => n.userId === cu.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  createNotification: async (data) => {
    const { recipientRole, userId, ...rest } = data;
    const all = getAll('wecare_notifications');
    const now = new Date().toISOString();
    const newItems = [];

    if (recipientRole) {
      getAll('wecare_users')
        .filter(u => u.role === recipientRole && u.active)
        .forEach(u => {
          newItems.push({ id: generateId('N'), userId: u.id, ...rest, read: false, createdAt: now });
        });
    } else if (userId) {
      newItems.push({ id: generateId('N'), userId, ...rest, read: false, createdAt: now });
    }

    setAll('wecare_notifications', [...all, ...newItems]);
    return newItems[0] || null;
  },

  markNotificationRead: async (id) => {
    setAll('wecare_notifications', getAll('wecare_notifications').map(n =>
      n.id === id ? { ...n, read: true } : n
    ));
    return { success: true };
  },

  markAllNotificationsRead: async () => {
    const cu = getCurrentUser();
    if (!cu) return { success: true };
    setAll('wecare_notifications', getAll('wecare_notifications').map(n =>
      n.userId === cu.id ? { ...n, read: true } : n
    ));
    return { success: true };
  },

  deleteNotification: async (id) => {
    setAll('wecare_notifications', getAll('wecare_notifications').filter(n => n.id !== id));
    return { success: true };
  },

  // ── Audit ──────────────────────────────────────────────────────────────────
  getAudit: async () => getAll('wecare_audit').slice(0, 1000),

  // ── Token management ───────────────────────────────────────────────────────
  setAuthToken: setToken,
  getAuthToken: getToken,
  logout: () => {
    _token = null;
    localStorage.removeItem('wecare_token');
  },
};
