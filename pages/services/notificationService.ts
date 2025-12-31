
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { AppData } from '../../types';

let alarmLoopInterval: any = null;
let audioCtx: AudioContext | null = null;

export const triggerNavEmotion = (type: string) => {
    const event = new CustomEvent('neon-emotion', { detail: { type } });
    window.dispatchEvent(event);
};

export const initAudio = () => {
    try {
        const CtxClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!audioCtx && CtxClass) {
            audioCtx = new CtxClass();
        }
    } catch (e) {}
};

const playAggressiveTone = () => {
    try {
        if (!audioCtx) initAudio();
        if (!audioCtx) return; 

        if (audioCtx.state === 'suspended') audioCtx.resume();
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        const now = audioCtx.currentTime;
        osc.type = 'sawtooth'; 
        
        // Aggressive High-Pitch Siren (800Hz to 2000Hz)
        osc.frequency.setValueAtTime(800, now); 
        osc.frequency.exponentialRampToValueAtTime(2000, now + 0.2); 
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.4);  

        gain.gain.setValueAtTime(0.8, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.4);

        osc.start(now);
        osc.stop(now + 0.5);
    } catch (e) {}
};

export const startContinuousAlarm = () => {
    if (alarmLoopInterval) return; 
    playAggressiveTone();
    if (navigator.vibrate) navigator.vibrate([1000, 500, 1000]);

    alarmLoopInterval = setInterval(() => {
        playAggressiveTone();
        if (navigator.vibrate) navigator.vibrate([500, 200]);
    }, 800); 
};

export const stopContinuousAlarm = () => {
    if (alarmLoopInterval) {
        clearInterval(alarmLoopInterval);
        alarmLoopInterval = null;
    }
};

export const requestNotificationPermission = async () => {
    try {
        if (Capacitor.isNativePlatform()) {
            const result = await LocalNotifications.requestPermissions();
            await LocalNotifications.createChannel({
                id: 'neon_ultra_alarm_v1', 
                name: 'NeonRent Critical Alarms',
                importance: 5,
                visibility: 1,
                vibration: true,
                lights: true,
                lightColor: '#FF0000',
                sound: undefined 
            });
            return result.display === 'granted';
        }
    } catch (e) {}
    return false;
};

export const scheduleRepeatingNotification = async (id: number, title: string, body: string, hour: number, minute: number) => {
    if (!Capacitor.isNativePlatform()) return false;
    try {
        await LocalNotifications.cancel({ notifications: [{ id }] });
        await LocalNotifications.schedule({
            notifications: [{
                title: "💊 " + title,
                body: body,
                id: id,
                channelId: 'neon_ultra_alarm_v1',
                schedule: { 
                    on: { hour, minute },
                    allowWhileIdle: true 
                },
                ongoing: true, 
                autoCancel: false
            }]
        });
        return true;
    } catch (e) { return false; }
};

export const cancelNotification = async (id: number) => {
   try { await LocalNotifications.cancel({ notifications: [{ id }] }); } catch(e) {}
};

export const scheduleMonthlyDefaulterNotification = async (dayOfMonth: number = 8) => {
    if (!Capacitor.isNativePlatform()) return;
    try {
        await LocalNotifications.cancel({ notifications: [{ id: 88888 }] });
        await LocalNotifications.schedule({
            notifications: [{
                title: "🚨 RENT DEADLINE!",
                body: `Check for pending dues. It's the ${dayOfMonth}th!`,
                id: 88888,
                channelId: 'neon_ultra_alarm_v1',
                schedule: { 
                    on: { day: dayOfMonth, hour: 10, minute: 0 },
                    allowWhileIdle: true 
                },
                ongoing: true
            }]
        });
    } catch (e) {}
};

export const syncAlarmsWithSystem = async (medicines: any[], rentDeadline: number = 8) => {
    if (!Capacitor.isNativePlatform()) return;
    if (medicines) {
        for (const med of medicines) {
            const [h, m] = med.time.split(':').map(Number);
            await scheduleRepeatingNotification(parseInt(med.id.slice(-8)), med.name, `Time to take your ${med.name}`, h, m);
        }
    }
    await scheduleMonthlyDefaulterNotification(rentDeadline);
};

export const refreshAllSchedules = async (data: AppData) => {
    if (!Capacitor.isNativePlatform()) return;
    await requestNotificationPermission();
    await syncAlarmsWithSystem(data.medicines || [], data.settings.rentPaymentDeadline || 8);
};
