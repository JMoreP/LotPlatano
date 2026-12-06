const fs = require('node:fs');
const path = require('node:path');
const { applicationDefault, cert, initializeApp } = require('firebase-admin/app');
const { FieldValue, Timestamp, getFirestore } = require('firebase-admin/firestore');

const DEVICE_ID = 'esp32_platano_01';
const DEVICE_NAME = 'ESP32 Lote Plátano 01';
const INTERVAL_MS = 5 * 60 * 1000; // 5 minutos

const HUMIDITY_MIN = 25;
const HUMIDITY_MAX = 80;
const TEMPERATURE_MIN = 22;
const TEMPERATURE_MAX = 30;

function initFirebaseAdmin() {
  const localKeyPath = path.join(__dirname, 'serviceAccountKey.json');

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    initializeApp({
      credential: applicationDefault(),
    });
    return getFirestore();
  }

  if (fs.existsSync(localKeyPath)) {
    const serviceAccount = JSON.parse(fs.readFileSync(localKeyPath, 'utf8'));
    initializeApp({
      credential: cert(serviceAccount),
    });
    return getFirestore();
  }

  console.error(
    '❌ No se encontró credencial de Firebase Admin.\n' +
      'Coloca tu archivo de cuenta de servicio en simulator/serviceAccountKey.json\n' +
      'o define la variable de entorno GOOGLE_APPLICATION_CREDENTIALS.'
  );
  process.exit(1);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function roundOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

function nextRandomWalkValue(current, min, max, maxDelta) {
  const delta = (Math.random() * 2 - 1) * maxDelta;
  return roundOneDecimal(clamp(current + delta, min, max));
}

function getCurrentHourStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), 0, 0, 0);
}

async function hasAlertInCurrentHour(db, tipo) {
  const hourStart = Timestamp.fromDate(getCurrentHourStart());
  const snapshot = await db.collection('alerts').where('timestamp', '>=', hourStart).get();
  return snapshot.docs.some((docSnap) => docSnap.data().tipo === tipo);
}

async function createAlertIfNotDuplicated(db, alertPayload) {
  const alreadyExists = await hasAlertInCurrentHour(db, alertPayload.tipo);
  if (alreadyExists) {
    console.log(
      `⏭️ Alerta "${alertPayload.tipo}" omitida: ya existe una alerta de este tipo en la hora actual.`
    );
    return;
  }

  await db.collection('alerts').add({
    ...alertPayload,
    timestamp: FieldValue.serverTimestamp(),
  });

  console.log(
    `🚨 Alerta creada [${alertPayload.severidad.toUpperCase()}] (${alertPayload.tipo}): ${alertPayload.descripcion}`
  );
}

const db = initFirebaseAdmin();

let currentHumidity = 55.0;
let currentTemperature = 24.5;
let isRunning = false;

async function simulateCycle() {
  if (isRunning) {
    return;
  }
  isRunning = true;

  try {
    currentHumidity = nextRandomWalkValue(currentHumidity, HUMIDITY_MIN, HUMIDITY_MAX, 4.0);
    currentTemperature = nextRandomWalkValue(
      currentTemperature,
      TEMPERATURE_MIN,
      TEMPERATURE_MAX,
      0.8
    );

    const readingRef = await db.collection('readings').add({
      deviceId: DEVICE_ID,
      timestamp: FieldValue.serverTimestamp(),
      humedad: currentHumidity,
      temperatura: currentTemperature,
    });

    await db.collection('devices').doc(DEVICE_ID).set(
      {
        lastSeen: FieldValue.serverTimestamp(),
        online: true,
        nombre: DEVICE_NAME,
      },
      { merge: true }
    );

    console.log(
      `📡 [${new Date().toLocaleTimeString()}] Lectura ${readingRef.id} -> Humedad: ${currentHumidity}% | Temperatura: ${currentTemperature}°C`
    );

    if (currentHumidity < 35) {
      await createAlertIfNotDuplicated(db, {
        tipo: 'estres_hidrico',
        severidad: 'preventiva',
        descripcion: `Humedad del suelo baja (${currentHumidity}%). Posible inicio de estrés hídrico.`,
        leida: false,
        recomendacion: 'Programar riego suplementario y revisar la humedad en la zona radicular.',
      });
    }

    if (currentTemperature > 26 && currentHumidity > 65) {
      await createAlertIfNotDuplicated(db, {
        tipo: 'hongo',
        severidad: 'critica',
        descripcion: `Condiciones críticas para hongos (${currentTemperature}°C y ${currentHumidity}% de humedad).`,
        leida: false,
        recomendacion:
          'Inspeccionar hojas por síntomas de Sigatoka negra y verificar drenaje del lote.',
      });
    }
  } catch (error) {
    console.error('❌ Error durante el ciclo del simulador:', error);
  } finally {
    isRunning = false;
  }
}

console.log(`🌱 Simulador ESP32 (${DEVICE_ID}) iniciado. Intervalo: cada 5 minutos.`);
simulateCycle();
const intervalId = setInterval(simulateCycle, INTERVAL_MS);

function shutdown() {
  clearInterval(intervalId);
  console.log('\n🛑 Simulador detenido.');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
