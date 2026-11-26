import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDays, diffInDays, parseDateKey, toLocalDateKey, todayLocal } from '@/src/utils/localDate';

const STORAGE_KEY = 'oncomente-treatments';

export interface Treatment {
  id: string;
  nome: string;
  frequencia: string;
  horaInicio: string;
  dataFim: string;       // 'DD/MM/YYYY'
  startDate: string;     // 'YYYY-MM-DD'
  nomeMedico?: string;
  contatoMedico?: string;
  nomeHospital?: string;
  obs?: string;
  calendarEventId?: string;
  notificationIds?: string[];
}

async function getAll(): Promise<Treatment[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

async function save(treatment: Omit<Treatment, 'id' | 'startDate'>): Promise<Treatment> {
  const all = await getAll();
  const newItem: Treatment = {
    ...treatment,
    id: Date.now().toString(),
    startDate: todayLocal(),
  };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...all, newItem]));
  return newItem;
}

async function update(id: string, data: Partial<Omit<Treatment, 'id'>>): Promise<void> {
  const all = await getAll();
  const updated = all.map((t) =>
    t.id === id ? { ...t, ...data, startDate: todayLocal() } : t,
  );
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

async function remove(id: string): Promise<void> {
  const all = await getAll();
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(all.filter((t) => t.id !== id)));
}

async function setNotificationIds(id: string, notificationIds: string[]): Promise<void> {
  const all = await getAll();
  const updated = all.map((t) => (t.id === id ? { ...t, notificationIds } : t));
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

export function getTreatmentDates(treatment: Treatment): string[] {
  const [day, month, year] = treatment.dataFim.split('/').map(Number);
  const end = new Date(year, month - 1, day);
  const dates: string[] = [];
  // Compara como Date: com dataFim vazia, `end` é inválido e a lista sai vazia.
  for (let key = treatment.startDate; parseDateKey(key) <= end; key = addDays(key, 1)) {
    dates.push(key);
  }
  return dates;
}

export function getDaysRemaining(treatment: Treatment): number {
  const [day, month, year] = treatment.dataFim.split('/').map(Number);
  const end = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export function getProgress(treatment: Treatment): number {
  const [day, month, year] = treatment.dataFim.split('/').map(Number);
  const end = new Date(year, month - 1, day);
  // Contagem inclusiva: o dia de início e o de término fazem parte do ciclo.
  const total = diffInDays(treatment.startDate, toLocalDateKey(end)) + 1;
  const elapsed = diffInDays(treatment.startDate, todayLocal()) + 1;
  if (total <= 0) return 100;
  return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
}

const treatmentStorage = { getAll, save, update, remove, setNotificationIds };
export default treatmentStorage;
