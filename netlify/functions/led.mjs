// ตัวกลางระหว่างหน้าเว็บกับ Blynk เพื่อไม่ให้ Token หลุดไปที่เบราว์เซอร์
const reply = (status, message) => Response.json({ message }, { status });
const LIMITS = { mode: ["v0", 0, 10], speed: ["v1", 1, 10], bright: ["v2", 0, 255] };

export default async (req) => {
  if (req.method !== "POST") return reply(405, "ใช้ได้เฉพาะ POST");

  const { BLYNK_TOKEN, CONTROL_PIN } = process.env;
  if (!BLYNK_TOKEN || !CONTROL_PIN) return reply(500, "ยังไม่ได้ตั้งค่า Environment variables");

  let data;
  try { data = await req.json(); } catch { return reply(400, "ข้อมูลไม่ถูกต้อง"); }

  if (data?.pin !== CONTROL_PIN) {
    await new Promise((r) => setTimeout(r, 1000)); // ชะลอการเดารหัส
    return reply(401, "รหัสควบคุมไม่ถูกต้อง");
  }

  const query = new URLSearchParams({ token: BLYNK_TOKEN });
  for (const [key, [pin, min, max]] of Object.entries(LIMITS)) {
    const v = data[key];
    if (Number.isInteger(v) && v >= min && v <= max) query.set(pin, v);
  }
  if ([...query.keys()].length === 1) return reply(400, "ไม่มีค่าที่จะส่ง");

  const base = "https://blynk.cloud/external/api";
  try {
    const res = await fetch(`${base}/batch/update?${query}`);
    if (!res.ok) return reply(502, "Blynk ปฏิเสธคำสั่ง ตรวจ Token และ Datastream");
    const online = await fetch(`${base}/isHardwareConnected?token=${encodeURIComponent(BLYNK_TOKEN)}`);
    const connected = (await online.text()).trim() === "true";
    return reply(200, connected ? "สำเร็จ" : "ส่งถึง Blynk แล้ว แต่บอร์ดออฟไลน์");
  } catch {
    return reply(502, "ติดต่อ Blynk ไม่ได้");
  }
};

export const config = { path: "/api/led" };
