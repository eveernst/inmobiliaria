import axiosInstance from './api';

// Shape of GET /notification (ReadNotificationDto): the logged-in user's own notices.
export interface NoticeRecord {
  id: number;
  message: string;
  type: string;
  date: string;
}

const getNotifications = async (): Promise<NoticeRecord[]> => {
  try {
    const response = await axiosInstance.get('/notification');
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    console.error('Error al obtener los avisos:', error);
    throw error;
  }
};

// Re-runs the due-date scan on demand (POST /notification/run-due-check).
// Restricted to SUPERUSER on the backend; used as a fallback for when the
// scheduled scan has not run (e.g. the host spun the service down).
const runDueDateCheck = async (): Promise<void> => {
  try {
    await axiosInstance.post('/notification/run-due-check');
  } catch (error) {
    console.error('Error al ejecutar el chequeo de vencimientos:', error);
    throw error;
  }
};

export { getNotifications, runDueDateCheck };
