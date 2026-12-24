// ตัวกลางระหว่างหน้าเว็บกับ Blynk เพื่อไม่ให้ Token หลุดไปที่เบราว์เซอร์
const reply = (status, body) => Response.json(body, { status });
const BASE = "https://blynk.cloud/external/api";
// โหมด1, เร็ว1, สว่าง1, โหมด2, เร็ว2, สว่าง2, สลับ, นาที, ลำดับตั้งเวลา
const RANGE = [[0,7],[1,10],[0,255],[0,7],[1,10],[0,255],[0,1],[0,180],[0,99999]];
const valid = (a) => Array.isArray(a) && a.length === RANGE.length &&
  a.every((v, i) => Number.isInteger(v) && v >= RANGE[i][0] && v <= RANGE[i][1]);

export default async (req) => {
  if (req.method !== "POST") return reply(405, { message: "ใช้ได้เฉพาะ POST" });
  const { BLYNK_TOKEN, CONTROL_PIN } = process.env;
  if (!BLYNK_TOKEN || !CONTROL_PIN) return reply(500, { message: "ยังไม่ได้ตั้งค่า Environment variables" });

  let data;
  try { data = await req.json(); } catch { return reply(400, { message: "ข้อมูลไม่ถูกต้อง" }); }

  if (data?.pin !== CONTROL_PIN) {
    await new Promise((r) => setTimeout(r, 1000)); // ชะลอการเดารหัส
    return reply(401, { message: "รหัสผ่านไม่ถูกต้อง" });
  }

  const token = encodeURIComponent(BLYNK_TOKEN);
  try {
    if (data.action === "set") {
      if (!valid(data.state)) return reply(400, { message: "ค่าที่ส่งไม่ถูกต้อง" });
      const q = new URLSearchParams({ token: BLYNK_TOKEN, v3: data.state.join(",") });
      const res = await fetch(`${BASE}/update?${q}`);
      if (!res.ok) return reply(502, { message: "Blynk ปฏิเสธคำสั่ง ตรวจ Datastream V3" });
    }
    const hw = await fetch(`${BASE}/isHardwareConnected?token=${token}`);
    if (!hw.ok) return reply(502, { message: "ตรวจ Token ใน Netlify" });
    const online = (await hw.text()).trim() === "true";

    let state = null;
    if (data.action !== "set") {
      const res = await fetch(`${BASE}/get?token=${token}&v3`);
      if (res.ok) {
        const nums = ((await res.text()).match(/\d+/g) || []).map(Number);
        if (valid(nums)) state = nums;
      }
    }
    return reply(200, { message: "สำเร็จ", online, state });
  } catch {
    return reply(502, { message: "ติดต่อ Blynk ไม่ได้" });
  }
};

export const config = { path: "/api/led" };
