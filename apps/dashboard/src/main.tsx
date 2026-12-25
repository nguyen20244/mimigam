import gifts from "../../../config/gifts.json";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

const API = "http://127.0.0.1:3000/api";
const GAME_PREVIEW_URL = "http://127.0.0.1:5173/?preview=1";
const OBS_URL = "http://127.0.0.1:5173/?obs=1";

const playbackLabels = {
  queued: "Đang chờ", playing: "Đang phát", completed: "Hết lượt",
  missed: "Chưa trình diễn", failed: "Lỗi video",
};
interface GiftRow {
  id: string;
  sentAt?: number;
  playback: keyof typeof playbackLabels;
  name: string;
  gift: string;
  count: number;
}

interface StatusData {
  enabled: boolean;
  volume: number;
  limited: number;
  pending: number;
  overflow: number;
  history: GiftRow[];
  missed: GiftRow[];
  outstanding: number;
  fps: number;
  memoryMb: number;
  simStatus: { connected: boolean; message: string };
  overlayEnabled: boolean;
  overlayMockUi: boolean;
  snapshotStats: {
    activeDragons: number;
    totalProfiles: number;
    highlightedCount: number;
    detailedCount: number;
    compactCount: number;
    commandsProcessed: number;
  };
  phase: { id: string; name: string; description: string };
  phaseRemainingSec: number;
  cycleNumber: number;
  isPaused: boolean;
  weather: string;
  isTestMode: boolean;
  tikfinity: { connected: boolean; comments: number; gifts: number; lastGiftId: string } | null;
  activeSpotlight: {
    request: {
      senderDisplayName: string;
      giftDisplayName: string;
      giftCount: number;
      tier: string;
      unlockLabel?: string;
    };
  } | null;
  personalPlaying: number;
  personalWaiting: number;
  flowers: number;
  spotlightQueueLength: number;
  unknownGiftCount: number;
}

function App() {
  const [missedOnly, setMissedOnly] = useState(false);
  const [offset, setOffset] = useState(0);
  const refreshId = useRef(0);
  const [notice, setNotice] = useState("");
  async function control(route: string, body: object, success: string) {
    try {
      const res = await fetch(API + "/control/" + route, {
        method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(body),
      });
      if (!res.ok || !(await res.json()).ok) throw Error();
      setNotice(success);
      await fetchStatus();
    } catch {
      setNotice("Chưa thực hiện được. Kiểm tra máy chủ, chế độ tạm dừng và hàng đợi.");
    }
  }
  const [status, setStatus] = useState<StatusData | null>(null);
  const [overlay, setOverlay] = useState(false);
  const [mockUi, setMockUi] = useState(true);
  const [viewerName, setViewerName] = useState("Người Xem Mới");
  const [commentText, setCommentText] = useState("rồng");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const fetchStatus = async () => {
    const id = ++refreshId.current;
    try {
      const res = await fetch(`${API}/status?offset=${offset}`);
      if (res.ok) {
        const data = (await res.json()) as StatusData;
        if (id !== refreshId.current) return;
        if (offset > 0 && offset >= data.outstanding) setOffset(Math.max(0, offset - 20));
        setStatus(data);
        setOverlay(data.overlayEnabled);
        setMockUi(data.overlayMockUi);
      }
    } catch {
      if (id === refreshId.current) setStatus(null);
    }
  };

  useEffect(() => {
    fetchStatus();
    const t = setInterval(fetchStatus, 1000);
    return () => clearInterval(t);
  }, [offset]);

  const toggleOverlay = async (nextOverlay: boolean, nextMock = mockUi) => {
    setOverlay(nextOverlay);
    setMockUi(nextMock);
    iframeRef.current?.contentWindow?.postMessage(
      { type: "TOGGLE_OVERLAY", enabled: nextOverlay, mockUi: nextMock },
      "*"
    );
    await fetch(`${API}/control/overlay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: nextOverlay, mockUi: nextMock }),
    }).catch(() => {});
  };

  const sendCommand = async (text: string) => {
    await fetch(`${API}/manual/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: viewerName, text }),
    }).catch(() => {});
    fetchStatus();
  };

  const sendGift = async (giftName: string, coins: number, repeat = 1) => {
    await fetch(`${API}/manual/gift`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: viewerName, giftName, coins, repeat }),
    }).catch(() => {});
    fetchStatus();
  };

  const toggleSim = async () => {
    const next = !(status?.simStatus.connected ?? false);
    await fetch(`${API}/simulation/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: next }),
    }).catch(() => {});
    fetchStatus();
  };

  const togglePause = async () => {
    const next = !(status?.isPaused ?? false);
    await fetch(`${API}/control/pause`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paused: next }),
    }).catch(() => {});
    fetchStatus();
  };

  const skipSpotlight = async () => {
    await fetch(`${API}/control/spotlight/skip`, { method: "POST" }).catch(() => {});
    fetchStatus();
  };

  const setWeather = async (weather: string) => {
    await fetch(`${API}/control/weather`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weather }),
    }).catch(() => {});
    fetchStatus();
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "380px 1fr", gap: 20, padding: 20, minHeight: "100vh" }}>
      {/* Left: Live 9:16 Preview */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong>Xem trước 9:16</strong>
          <span style={{ fontSize: 12, padding: "2px 8px", borderRadius: 6, background: "#ef4444", fontWeight: 700 }}>
            {!status ? "Chờ máy chủ" : status.isTestMode ? "TEST MODE" :
              status.tikfinity?.connected ? "Đã nối TikFinity" : "Chờ TikFinity"}
          </span>
        </div>
        <div style={{ width: 360, height: 640, borderRadius: 14, overflow: "hidden", border: "2px solid #334155", background: "#000" }}>
          <iframe
            ref={iframeRef}
            src={GAME_PREVIEW_URL}
            title="Dragonverse Preview"
            style={{ width: "100%", height: "100%", border: "none" }}
          />
        </div>
        <div style={{ fontSize: 12, color: "#94a3b8" }}>
          URL OBS Browser Source (1080×1920, không có lớp phủ):
          <code style={{ display: "block", marginTop: 4, padding: 6, background: "#1e293b", borderRadius: 6, color: "#38bdf8" }}>
            {OBS_URL}
          </code>
        </div>
      </div>

      {/* Right: Controls */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <h1 style={{ margin: 0, fontSize: 22, color: "#ffd166" }}>
          DRAGONVERSE LIVE v2.0 – Bảng Điều Khiển Người Dẫn
        </h1>

        {/* Telemetry */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          <Card label="FPS Game" value={`${status?.fps ?? "--"}`} />
          <Card label="RAM Server" value={`${status?.memoryMb ?? "--"} MB`} />
          <Card
            label="Rồng trên sân / Hồ sơ"
            value={`${status?.snapshotStats.activeDragons ?? "--"} / ${status?.snapshotStats.totalProfiles ?? 0}`}
          />
          <Card
            label="Chu kỳ / Giai đoạn"
            value={`#${status?.cycleNumber ?? 1} • ${status?.phase.name ?? "--"} (${status?.phaseRemainingSec ?? 0}s)`}
          />
        </div>

        {/* Safe-zone Overlay */}
        <Section title="Kiểm tra vùng bị che TikTok (Bắt buộc)">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button
              onClick={() => toggleOverlay(!overlay, mockUi)}
              style={btnStyle(overlay ? "#ef4444" : "#2563eb")}
            >
              {overlay ? "Ẩn vùng TikTok che" : "Hiện vùng TikTok che"}
            </button>
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 14 }}>
              <input
                type="checkbox"
                checked={mockUi}
                onChange={(e) => toggleOverlay(overlay, e.target.checked)}
              />
              Hiện mô phỏng giao diện TikTok (khung chat, nút phải)
            </label>
          </div>
        </Section>

        {status?.tikfinity && (
          <Section title="TikTok LIVE · TikFinity Desktop">
            <p>{status.tikfinity.connected ? "Đã nối ứng dụng. Gõ RỒNG trên LIVE để kiểm tra." :
              "Chưa kết nối. Mở TikFinity Desktop trên máy này. Đang tự thử lại…"}</p>
            <p>Bình luận nhận được {status.tikfinity.comments} · Quà {status.tikfinity.gifts} · ID quà gần nhất {status.tikfinity.lastGiftId || "—"}</p>
          </Section>
        )}
        {status && <Section title="An toàn phát sóng">
          <div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"center"}}>
            <button style={btnStyle(status.enabled ? "#be123c" : "#047857")}
              onClick={() => control("spotlight/toggle", {enabled:!status.enabled},
                status.enabled ? "Đã dừng trình diễn và xóa hàng chờ. Vẫn ghi nhận quà." : "Đã bật trình diễn.")}>
              {status.enabled ? "Dừng hiệu ứng và xóa hàng chờ" : "Bật lại hiệu ứng"}
            </button>
            <label>Âm lượng {Math.round(status.volume*100)}%
              <input type="range" min="0" max="100" step="5" value={Math.round(status.volume*100)}
                onChange={e => {
                  const volume = Number(e.target.value)/100;
                  setStatus({...status,volume});
                  void control("volume",{volume},"Đã cập nhật âm lượng.");
                }}/>
            </label>
            {!status.isTestMode && <button style={btnStyle("#0369a1")}
              onClick={() => control("backup",{},"Đã sao lưu vào data/backup.db")}>Sao lưu</button>}
          </div>
          <p style={{color:"#94a3b8",fontSize:13}}>Quà giữ khi tạm dừng {status.pending} · Quà quá tải chỉ hiện cảm ơn {status.overflow} · Lệnh bị giới hạn {status.limited}</p>
          <div role="status" style={{color:"#fcd34d"}}>{notice}</div>
        </Section>}
        {status && <Section title="Điều phối quà tặng">
          <div style={{display:"flex", gap:8, marginBottom:12}}>
            <button onClick={() => setMissedOnly(false)} style={btnStyle(missedOnly ? "#334155" : "#0369a1")}>
              Gần đây ({status.history.length})
            </button>
            <button onClick={() => setMissedOnly(true)} style={btnStyle(missedOnly ? "#92400e" : "#334155")}>
              Cần xử lý ({status.outstanding})
            </button>
          </div>
          <small style={{color:"#a7b8d1"}}>Phát lại chỉ chiếu hiệu ứng. XP và vật phẩm giữ nguyên.</small>
          <div style={{maxHeight:300,overflow:"auto"}}>
            {(missedOnly ? status.missed : status.history).map(r => {
              const busy = r.playback === "queued" || r.playback === "playing";
              const alert = r.playback === "missed" || r.playback === "failed";
              return <div key={r.id} style={{display:"grid",gridTemplateColumns:"1fr auto auto",gap:12,
                alignItems:"center",padding:"10px 0",borderBottom:"1px solid #253248"}}>
                <span><b>{r.name}</b> · {r.gift} × {r.count}<br/>
                  <small style={{color:"#94a3b8"}}>{r.sentAt && new Date(r.sentAt).toLocaleString("vi-VN")}</small>
                </span>
                <span style={{color:alert ? "#fbbf24" : busy ? "#67e8f9" : "#a7b8d1"}}>{playbackLabels[r.playback]}</span>
                <button style={{...btnStyle("#334155"),opacity:busy ? .45 : 1}}
                  disabled={status.isPaused || !status.enabled || busy}
                  onClick={() => control("replay",{id:r.id},"Đã xếp lịch phát lại.")}>Phát lại</button>
              </div>;
            })}
            {(missedOnly ? status.outstanding : status.history.length) === 0 &&
              <p>{missedOnly ? "Không có quà cần xử lý." : "Chưa nhận quà."}</p>}
          </div>
          {missedOnly && status.outstanding > 20 && <div style={{display:"flex",gap:12,alignItems:"center",marginTop:8}}>
            <button disabled={!offset} onClick={() => setOffset(offset-20)} style={btnStyle("#334155")}>Trước</button>
            <span>{offset+1}–{Math.min(offset+20,status.outstanding)} / {status.outstanding}</span>
            <button disabled={offset+20>=status.outstanding} onClick={() => setOffset(offset+20)} style={btnStyle("#334155")}>Sau</button>
          </div>}
        </Section>}
        {/* Playback & Weather */}
        <Section title="Điều khiển thế giới">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button onClick={togglePause} style={btnStyle(status?.isPaused ? "#10b981" : "#f59e0b")}>
              {status?.isPaused ? "Tiếp tục game" : "Tạm dừng game"}
            </button>
            {status?.isTestMode && <button
              onClick={toggleSim}
              style={btnStyle(status?.simStatus.connected ? "#10b981" : "#475569")}
            >
              {status?.simStatus.connected ? "Mô phỏng tự động: ĐANG BẬT" : "Mô phỏng tự động: ĐANG TẮT"}
            </button>}
            {(["clear", "aurora", "storm"] as const).map((w) => (
              <button
                key={w}
                onClick={() => setWeather(w)}
                style={btnStyle(status?.weather === w ? "#a855f7" : "#334155")}
              >
                Thời tiết: {w === "clear" ? "Quang đãng" : w === "aurora" ? "Cực quang" : "Bão"}
              </button>
            ))}
          </div>
        </Section>

        {status?.isTestMode && <>
        <Section title="Nhập tay bình luận kiểm thử (Adapter Manual)">
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <input
              value={viewerName}
              onChange={(e) => setViewerName(e.target.value)}
              placeholder="Tên người xem"
              style={inputStyle}
            />
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Nội dung lệnh"
              style={inputStyle}
            />
            <button onClick={() => sendCommand(commentText)} style={btnStyle("#22d3ee", "#0f172a")}>
              Gửi lệnh
            </button>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["rồng", "bay", "ăn", "lửa", "đánh"].map((cmd) => (
              <button key={cmd} onClick={() => sendCommand(cmd)} style={btnStyle("#334155")}>
                Gõ "{cmd}"
              </button>
            ))}
          </div>
        </Section>

        </>}
        <Section title="Quà tặng · Hình ảnh và âm thanh">
          <div style={{ marginBottom: 10, fontSize: 13, color: "#cbd5e1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>
              Đang spotlight:{" "}
              <strong style={{ color: "#ffd166" }}>
                {status?.activeSpotlight
                  ? `${status.activeSpotlight.request.senderDisplayName} – ${status.activeSpotlight.request.giftDisplayName} (Bậc ${status.activeSpotlight.request.tier})`
                  : "Trống"}
              </strong>{" "}
              • Quà nhỏ đang hiện <strong>{status?.personalPlaying ?? 0}/5</strong> · Chờ {status?.personalWaiting ?? 0} · Vườn {status?.flowers ?? 0} hoa<br />
              • Hàng đợi sân khấu: <strong>{status?.spotlightQueueLength ?? 0}</strong> • Quà chưa map:{" "}
              <strong>{status?.unknownGiftCount ?? 0}</strong>
            </span>
            {status?.activeSpotlight && (
              <button onClick={skipSpotlight} style={btnStyle("#ef4444")}>
                Bỏ qua Spotlight
              </button>
            )}
          </div>
          {gifts.giftMappings.map(item => (
            <div key={item.giftKey} style={{display:"grid", gridTemplateColumns:"1fr 2fr auto", alignItems:"center", gap:10, padding:"10px 0", borderTop:"1px solid #334155", fontSize:14}}>
              <span>{item.presentation.icon} <b>{item.aliases[0]}</b><br/>{item.expectedCoins.toLocaleString("vi-VN")} xu</span>
              <span>{item.presentation.label}<br/>
                <small style={{color:"#a5dafa"}}>{item.videoUrl ? "Video 7 giây · vỗ cánh và gầm" : "Hiệu ứng trên sân"} · Bậc {item.tier}</small>
              </span>
              {status?.isTestMode && <button style={btnStyle("#475569")} onClick={() => sendGift(item.aliases[0], item.expectedCoins, 1)}>Thử</button>}
            </div>
          ))}
          {status?.isTestMode && <button onClick={() => sendGift("Quà Lạ Chưa Map", 0, 1)} style={btnStyle("#475569")}>Thử quà khác</button>}
        </Section>
      </div>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ background: "#1e293b", padding: 12, borderRadius: 10, border: "1px solid #334155" }}>
      <div style={{ fontSize: 12, color: "#94a3b8" }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "#111827", padding: 14, borderRadius: 12, border: "1px solid #1f2937" }}>
      <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10, color: "#cbd5e1" }}>{title}</div>
      {children}
    </div>
  );
}

const btnStyle = (bg: string, color = "#ffffff"): React.CSSProperties => ({
  background: bg,
  color,
  border: "none",
  borderRadius: 8,
  padding: "8px 14px",
  fontWeight: 700,
  cursor: "pointer",
});

const inputStyle: React.CSSProperties = {
  background: "#0f172a",
  color: "#f8fafc",
  border: "1px solid #334155",
  borderRadius: 8,
  padding: "8px 10px",
  flex: 1,
};

createRoot(document.getElementById("root")!).render(<App />);
