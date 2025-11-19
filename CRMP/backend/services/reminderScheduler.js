const { processPendingNotifications } = require('./outboundNotificationService');
const { sendDailyPushReminders } = require('./dailyReminderService');

const DEFAULT_INTERVAL_MS = Number(process.env.REMINDER_WORKER_INTERVAL_MS || 60_000);

let intervalHandle = null;
let isProcessing = false;

const runWorkerCycle = async () => {
  if (isProcessing) {
    return;
  }

  isProcessing = true;
  try {
    await processPendingNotifications();
    await sendDailyPushReminders();
  } catch (error) {
    console.error('Reminder scheduler cycle error:', error?.message || error);
  } finally {
    isProcessing = false;
  }
};

const startReminderScheduler = () => {
  if (intervalHandle) {
    return;
  }

  if (DEFAULT_INTERVAL_MS <= 0) {
    console.warn('Reminder scheduler disabled due to non-positive interval');
    return;
  }

  intervalHandle = setInterval(runWorkerCycle, DEFAULT_INTERVAL_MS);
  setTimeout(runWorkerCycle, 5_000);
  console.log(`Reminder scheduler started (interval ${DEFAULT_INTERVAL_MS}ms)`);
};

module.exports = {
  startReminderScheduler
};
