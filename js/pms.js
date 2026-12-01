const STORAGE_KEYS = {
  UNITS: "pms_units_v3",
  TICKETS: "pms_tickets_v3",
  MESSAGES: "pms_messages_v3",
  PAYMENTS: "pms_payments_v3"
};

function initPMSData() {
  if (!localStorage.getItem(STORAGE_KEYS.UNITS)) {
    const defaultUnits = [
      {
        id: "U-101",
        name: "Unit 101 - Maple Bldg",
        type: "2BR Condo",
        rent: 15000,
        amountPaid: 0,
        remainingBalance: 0,
        status: "Vacant",
        tenant: "-",
        rentStatus: "-"
      },
      {
        id: "U-102",
        name: "Unit 102 - Maple Bldg",
        type: "1BR Studio",
        rent: 10500,
        amountPaid: 0,
        remainingBalance: 0,
        status: "Vacant",
        tenant: "-",
        rentStatus: "-"
      }
     
    ];
    localStorage.setItem(STORAGE_KEYS.UNITS, JSON.stringify(defaultUnits));
  }

  if (!localStorage.getItem(STORAGE_KEYS.TICKETS)) {
    localStorage.setItem(STORAGE_KEYS.TICKETS, JSON.stringify([]));
  }

  if (!localStorage.getItem(STORAGE_KEYS.MESSAGES)) {
    localStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify([]));
  }

  if (!localStorage.getItem(STORAGE_KEYS.PAYMENTS)) {
    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify([]));
  }
}


function getUnits() {
  initPMSData();
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.UNITS));
}

function saveUnits(units) {
  localStorage.setItem(STORAGE_KEYS.UNITS, JSON.stringify(units));
}

function assignTenantToUnit(unitId, tenantUsername, customMonthlyRent) {
  const units = getUnits();
  const target = units.find((u) => u.id === unitId);
  if (!target) return;

  const finalRent = customMonthlyRent && Number(customMonthlyRent) > 0
    ? Number(customMonthlyRent)
    : Number(target.rent);

  target.status = "Occupied";
  target.tenant = tenantUsername;
  target.rent = finalRent;
  target.amountPaid = 0;
  target.remainingBalance = finalRent;
  target.rentStatus = "Unpaid";
  saveUnits(units);
}


function getPayments() {
  initPMSData();
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.PAYMENTS));
}

function savePayments(payments) {
  localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));
}

function submitTenantPayment(paymentData) {
  const payments = getPayments();
  const now = new Date();
  const formattedTime =
    now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) +
    " • " +
    now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  payments.unshift({
    id: "PAY-" + (100 + payments.length + 1),
    unitId: paymentData.unitId,
    unitName: paymentData.unitName,
    tenantUsername: paymentData.tenantUsername,
    tenantName: paymentData.tenantName,
    paymentType: paymentData.paymentType,
    bankMethod: paymentData.bankMethod,
    referenceNo: paymentData.referenceNo,
    amount: Number(paymentData.amount),
    receiptFile: paymentData.receiptFile,
    submittedAt: formattedTime,
    createdAt: now.toISOString(),
    verificationStatus: "Pending Verification",
    adminRemarks: "Awaiting admin receipt check."
  });

  savePayments(payments);
}

function getTickets() {
  initPMSData();
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.TICKETS));
}

function saveTickets(tickets) {
  localStorage.setItem(STORAGE_KEYS.TICKETS, JSON.stringify(tickets));
}

function getMessages() {
  initPMSData();
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.MESSAGES));
}

function getConversation(userA, userB) {
  return getMessages().filter(
    (m) =>
      (m.senderUsername === userA && m.recipientUsername === userB) ||
      (m.senderUsername === userB && m.recipientUsername === userA)
  );
}

function sendDirectMessage(senderUsername, senderName, recipientUsername, text) {
  const messages = getMessages();
  const now = new Date();
  const formattedTime =
    now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) +
    " • " +
    now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  messages.push({
    id: "M-" + (messages.length + 1),
    senderUsername: senderUsername,
    senderName: senderName,
    recipientUsername: recipientUsername,
    text: text.trim(),
    timestamp: formattedTime
  });

  localStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(messages));
}

function readUploadedFiles(fileList) {
  const files = Array.from(fileList || []);
  return Promise.all(
    files.map(
      (file) =>
        new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            resolve({
              name: file.name,
              type: file.type || "application/octet-stream",
              dataUrl: reader.result
            });
          };
          reader.readAsDataURL(file);
        })
    )
  );
}

function formatRoleBadge(role) {
  if (role === "admin") return "Admin";
  if (role === "staff") return "Staff";
  return "Tenant";
}

function formatPeso(amount) {
  return "₱" + Number(amount).toLocaleString();
}