import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import useLiveTips from "./useLiveTips";

const formatMoney = (amount, currency = "INR") => {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
};

const groupTotalsByCurrency = (tips) => {
  return tips.reduce((acc, tip) => {
    const currency = tip.currency || "INR";
    acc[currency] = (acc[currency] || 0) + tip.amount;
    return acc;
  }, {});
};

const getTipStyle = (amount) => {
  if (amount >= 5000) return { bg: "bg-red-500/20",   border: "border-red-500",   text: "text-red-400",   dot: "bg-red-400"   };
  if (amount >= 1000) return { bg: "bg-pink-500/20",  border: "border-pink-500",  text: "text-pink-400",  dot: "bg-pink-400"  };
  if (amount >= 500)  return { bg: "bg-green-500/20", border: "border-green-500", text: "text-green-400", dot: "bg-green-400" };
  if (amount >= 100)  return { bg: "bg-blue-500/20",  border: "border-blue-500",  text: "text-blue-400",  dot: "bg-blue-400"  };
  if (amount.currency != "INR") return { bg: "bg-green-500/20", border: "border-green-500", text: "text-green-400", dot: "bg-green-400" };
  return { bg: "bg-white/[0.03]", border: "border-white/[0.07]", text: "text-gray-400", dot: "bg-gray-600" };
};

const NAV_ITEMS = [
  { id: "live", label: "Live tips", icon: "ti-flame" },
  { id: "monthly", label: "Monthly", icon: "ti-chart-bar" },
  { id: "payments", label: "Payments", icon: "ti-wallet" },
  { id: "overlays", label: "Overlays", icon: "ti-layout" },
  { id: "sounds", label: "Meme Sounds", icon: "ti-volume", isNew: true },
];

/* ================================
   MAIN DASHBOARD
================================ */

const TipsDashboard = () => {
  const navigate = useNavigate();

  const [activeView, setActiveView] = useState("live");

  const [oldTips, setOldTips] = useState([]);
  const [newTips, setNewTips] = useState([]);

  const [authenticated, setAuthenticated] = useState(null);
  const [streamer, setStreamer] = useState(null);

  const [goalName,    setGoalName]    = useState("");
  const [goalTarget,  setGoalTarget]  = useState("");
  const [goalMessage, setGoalMessage] = useState("");
  const [goalLoading, setGoalLoading] = useState(false);

  const [monthlyTips,    setMonthlyTips]    = useState([]);
  const [monthlyLoading, setMonthlyLoading] = useState(false);

  const [paymentData, setPaymentData] = useState(null);
const [paymentLoading, setPaymentLoading] = useState(false);

const [upiId, setUpiId] = useState("");
const [upiSaving, setUpiSaving] = useState(false);
const [upiMessage, setUpiMessage] = useState("");

// ── Meme sounds state ──
const [masterSounds, setMasterSounds]       = useState([]);
const [customSounds, setCustomSounds]       = useState([]);
const [enabledSoundIds, setEnabledSoundIds] = useState([]);
const [soundsSaving, setSoundsSaving]       = useState(false);
const [soundsMessage, setSoundsMessage]     = useState("");
const [soundsLoading, setSoundsLoading]     = useState(false);

const [uploadName, setUploadName]           = useState("");
const [uploadFile, setUploadFile]           = useState(null);
const [uploading, setUploading]             = useState(false);
const [uploadError, setUploadError]         = useState("");
const [uploadSuccess, setUploadSuccess]     = useState("");
const [deletingId, setDeletingId]           = useState(null);
const fileInputRef                          = useRef(null);

const currentPreviewAudio = useRef(null);

  const [selectedMonth,  setSelectedMonth]  = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  const tipSound = useRef(new Audio("/sounds/tip.mp3"));

  // unlock sound on first click
  useEffect(() => {
    const unlock = () => {
      tipSound.current.play().catch(() => {});
      tipSound.current.pause();
      tipSound.current.currentTime = 0;
      window.removeEventListener("click", unlock);
    };
    window.addEventListener("click", unlock);
  }, []);

  // listen for live tips
  useLiveTips((tip) => {
  console.log("🔥 LIVE TIP RECEIVED:", tip);

  setNewTips((prev) => [tip, ...prev]);

  tipSound.current.currentTime = 0;
  tipSound.current.play().catch(() => {});
}, streamer?.username);

const getMonthlyPayout = async (mv) => {
  try {
    setPaymentLoading(true);

    const [year, month] = mv.split("-");

    const res = await fetch(
      `${import.meta.env.VITE_BACKEND_URL}/auth/monthly-payout?year=${year}&month=${month}`,
      {
        credentials: "include",
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(
        data.message || "Failed to fetch payout"
      );
    }

    setPaymentData(data);
    setUpiId(data.upiId || "");
  } catch (error) {
    console.error("Payout error:", error);
    setPaymentData(null);
  } finally {
    setPaymentLoading(false);
  }
};

useEffect(() => {
  if (
    authenticated === true &&
    activeView === "payments"
  ) {
    getMonthlyPayout(selectedMonth);
  }
}, [
  authenticated,
  activeView,
  selectedMonth,
]);

const saveUpi = async () => {
  try {
    setUpiSaving(true);
    setUpiMessage("");

    const res = await fetch(
      `${import.meta.env.VITE_BACKEND_URL}/auth/upi`,
      {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          upiId,
        }),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(
        data.message || "Failed to save UPI ID"
      );
    }

    setUpiId(data.upiId);

    setUpiMessage(
      "UPI ID saved successfully."
    );

    setPaymentData((prev) =>
      prev
        ? {
            ...prev,
            upiId: data.upiId,
          }
        : prev
    );
  } catch (error) {
    setUpiMessage(error.message);
  } finally {
    setUpiSaving(false);
  }
};

// ── Meme sounds helpers ──

const getSoundUrl = (file) => {
  if (!file) return "";
  if (file.startsWith("http") || file.startsWith("blob:")) return file;
  if (file.startsWith("/uploads/")) {
    return `${import.meta.env.VITE_BACKEND_URL}${file}`;
  }
  return file;
};

const loadSoundsData = async () => {
  try {
    setSoundsLoading(true);
    const [masterRes, meRes] = await Promise.all([
      fetch(`${import.meta.env.VITE_BACKEND_URL}/auth/master-sounds`),
      fetch(`${import.meta.env.VITE_BACKEND_URL}/auth/me`, { credentials: "include" }),
    ]);

    const masterData = await masterRes.json();
    const meData = await meRes.json();

    if (masterRes.ok && Array.isArray(masterData)) {
      setMasterSounds(masterData);
    }

    if (meRes.ok && meData.streamer) {
      const customs = meData.streamer.customMemeSounds || [];
      setCustomSounds(customs);

      if (meData.streamer.memeSounds && meData.streamer.memeSounds.length > 0) {
        setEnabledSoundIds(meData.streamer.memeSounds.map((s) => s.id));
      } else if (Array.isArray(masterData)) {
        // By default, select all sounds if not customized yet
        setEnabledSoundIds([...customs.map((s) => s.id), ...masterData.map((s) => s.id)]);
      }
    }
  } catch (err) {
    console.error("Sounds loading error:", err);
  } finally {
    setSoundsLoading(false);
  }
};

const handleUploadSound = async (e) => {
  e.preventDefault();
  setUploadError("");
  setUploadSuccess("");

  if (!uploadFile) {
    setUploadError("Please select an audio file to upload.");
    return;
  }

  const name = uploadName.trim() || uploadFile.name.replace(/\.[^/.]+$/, "");
  if (!name) {
    setUploadError("Please provide a name for this sound.");
    return;
  }

  try {
    setUploading(true);
    const formData = new FormData();
    formData.append("name", name);
    formData.append("audio", uploadFile);

    const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/auth/upload-meme-sound`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || "Failed to upload sound");
    }

    setUploadSuccess(`"${data.sound.name}" uploaded successfully!`);
    setUploadName("");
    setUploadFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";

    setCustomSounds(data.customMemeSounds || []);
    if (data.sound?.id) {
      setEnabledSoundIds((prev) => [...prev, data.sound.id]);
    }
    setStreamer((prev) =>
      prev ? { ...prev, customMemeSounds: data.customMemeSounds, memeSounds: data.memeSounds } : prev
    );
  } catch (err) {
    setUploadError(err.message);
  } finally {
    setUploading(false);
  }
};

const handleDeleteCustomSound = async (soundId) => {
  const confirmed = window.confirm("Are you sure you want to delete this custom meme sound?");
  if (!confirmed) return;

  try {
    setDeletingId(soundId);
    const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/auth/meme-sound/${soundId}`, {
      method: "DELETE",
      credentials: "include",
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to delete sound");

    setCustomSounds(data.customMemeSounds || []);
    setEnabledSoundIds((prev) => prev.filter((id) => id !== soundId));
    setStreamer((prev) =>
      prev ? { ...prev, customMemeSounds: data.customMemeSounds, memeSounds: data.memeSounds } : prev
    );
  } catch (err) {
    alert(err.message);
  } finally {
    setDeletingId(null);
  }
};

const saveSounds = async () => {
  try {
    setSoundsSaving(true);
    setSoundsMessage("");

    const res = await fetch(
      `${import.meta.env.VITE_BACKEND_URL}/auth/meme-sounds`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ soundIds: enabledSoundIds }),
      }
    );

    const data = await res.json();

    if (!res.ok) throw new Error(data.message || "Failed to save sounds");

    setSoundsMessage("Meme sounds saved successfully!");
    setStreamer((prev) => (prev ? { ...prev, memeSounds: data.memeSounds } : prev));
  } catch (err) {
    setSoundsMessage(err.message);
  } finally {
    setSoundsSaving(false);
  }
};

const toggleSound = (soundId) => {
  setEnabledSoundIds((prev) =>
    prev.includes(soundId)
      ? prev.filter((id) => id !== soundId)
      : [...prev, soundId]
  );
};

const selectAllSounds = () => {
  const allIds = [
    ...customSounds.map((s) => s.id),
    ...masterSounds.map((s) => s.id),
  ];
  setEnabledSoundIds(allIds);
};

const deselectAllSounds = () => {
  setEnabledSoundIds([]);
};

const previewSound = (file) => {
  if (currentPreviewAudio.current) {
    currentPreviewAudio.current.pause();
    currentPreviewAudio.current.currentTime = 0;
  }
  const audioUrl = getSoundUrl(file);
  const audio = new Audio(audioUrl);
  audio.volume = 0.5;
  currentPreviewAudio.current = audio;
  audio.play().catch(() => {});
};

useEffect(() => {
  if (authenticated === true && activeView === "sounds") {
    loadSoundsData();
  }
}, [authenticated, activeView]);

  // fetch old tips
  const getTips = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/donations/getTips`,
        { credentials: "include" }
      );

      const data = await res.json();

      if (res.status === 200) {
        const last10 = data
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, 10);

        setOldTips(last10);
      }
    } catch (err) {
      console.log(err);
    }
  };

  const getMonthlyTips = async (mv) => {
    try {
      setMonthlyLoading(true);
      const [year, month] = mv.split("-");
      const res  = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/donations/monthlyTips?year=${year}&month=${month}`,
        { credentials: "include" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to fetch monthly tips");
      setMonthlyTips(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Monthly tips error:", e);
      setMonthlyTips([]);
    } finally {
      setMonthlyLoading(false);
    }
  };

  useEffect(() => {
    checkSession();
  }, []);

  useEffect(() => {
    if (authenticated === true) {
      getTips();
      getMonthlyTips(selectedMonth);
    }
  }, [authenticated]);

  useEffect(() => {
    if (authenticated === true) getMonthlyTips(selectedMonth);
  }, [selectedMonth]);

  useEffect(() => {
    if (authenticated === false) {
      navigate("/login");
    }
  }, [authenticated, navigate]);

  const checkSession = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/auth/me`,
        { credentials: "include" }
      );

      if (!res.ok) {
        setAuthenticated(false);
        return;
      }

      const data = await res.json();
      setStreamer(data.streamer);
      setAuthenticated(true);
    } catch {
      setAuthenticated(false);
    }
  };

  const logout = async () => {
    try {
      await fetch(`${import.meta.env.VITE_BACKEND_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // still leave the dashboard
    } finally {
      setAuthenticated(false);
      setStreamer(null);
      navigate("/login");
    }
  };

  const createGoal = async () => {
    if (!goalName.trim()) {
      setGoalMessage("Please enter a goal name");
      return;
    }

    if (!goalTarget || Number(goalTarget) <= 0) {
      setGoalMessage("Please enter a valid goal amount");
      return;
    }

    try {
      setGoalLoading(true);
      setGoalMessage("");

      const res = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/donations/setGoal`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            name: goalName,
            target: Number(goalTarget),
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to create goal");
      }

      setGoalMessage("Goal created successfully!");
      setGoalName("");
      setGoalTarget("");
    } catch (error) {
      console.error(error);
      setGoalMessage(error.message);
    } finally {
      setGoalLoading(false);
    }
  };

  const resetGoal = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to reset the current goal to ₹0?"
    );

    if (!confirmed) return;

    try {
      setGoalLoading(true);
      setGoalMessage("");

      const res = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/donations/resetGoal`,
        { method: "POST", credentials: "include" }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to reset goal");
      }

      setGoalMessage("Goal reset successfully!");
    } catch (error) {
      console.error(error);
      setGoalMessage(error.message);
    } finally {
      setGoalLoading(false);
    }
  };

  const replayTip = async (tipId) => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/donations/replayTip`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ tipId }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to replay tip");
      }

      console.log("Tip replayed successfully");
    } catch (error) {
      console.error("Replay error:", error.message);
    }
  };

  /* ================================
     STATS
  ================================= */

  const allTips                 = [...newTips, ...oldTips];
  const totalsByCurrency        = groupTotalsByCurrency(allTips);
  const supporters              = allTips.length;
  const monthlyTotalsByCurrency = groupTotalsByCurrency(monthlyTips);

  const monthOptions = Array.from({ length: 24 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    return {
      value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
    };
  });

  if (authenticated === null) {
    return (
      <div className="min-h-screen bg-[#0e0e0e] flex items-center justify-center">
        <span className="text-sm text-gray-600">Checking session…</span>
      </div>
    );
  }

  if (authenticated === false) {
    return (
      <div className="min-h-screen bg-[#0e0e0e] flex items-center justify-center">
        <span className="text-sm text-gray-600">Redirecting to login…</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0e0e0e] flex text-white">

      {/* ── Sidebar ── */}
      <aside className="w-[220px] shrink-0 bg-[#111] border-r border-white/[0.07] flex flex-col sticky top-0 h-screen">
        <div className="px-5 py-6 border-b border-white/[0.07]">
          <p className="text-[13px] font-medium tracking-tight">Tips Dashboard</p>
          {streamer && (
            <p className="text-[11px] text-gray-600 mt-0.5 truncate">
              {streamer.displayName || streamer.username}
            </p>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveView(item.id); if (item.id === "overlays") setGoalMessage(""); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] text-left transition-colors
                  ${active
                    ? "bg-white/[0.06] text-white font-medium"
                    : "text-gray-500 hover:text-white hover:bg-white/[0.04]"
                  }`}
              >
                <i className={`ti ${item.icon} text-base`} aria-hidden="true" />
                <span>{item.label}</span>
                {item.isNew && (
                  <span className="ml-auto text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-[0_0_10px_rgba(236,72,153,0.45)] animate-pulse leading-none">
                    NEW
                  </span>
                )}
                {item.id === "live" && newTips.length > 0 && (
                  <span className="ml-auto text-[10px] font-semibold bg-red-500 text-white rounded-full px-1.5 py-px leading-[18px]">
                    {newTips.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-5 border-t border-white/[0.07]">
          <div>
            <p className="text-[11px] text-gray-600 mb-1">Total tips</p>
            <p className="text-[18px] font-medium tracking-tight break-all">
              {Object.entries(totalsByCurrency).map(([c, a]) => formatMoney(a, c)).join(" · ") || "₹0"}
            </p>
            <p className="text-[11px] text-gray-600 mt-1">
              {supporters} {supporters === 1 ? "supporter" : "supporters"}
            </p>
          </div>


        </div>
      </aside>

      {/* ── Main ── */}
      <main className="flex-1 min-w-0 flex flex-col">

        {/* Header */}
        <header className="sticky top-0 z-10 bg-[#0e0e0e]/90 backdrop-blur border-b border-white/[0.07] px-7 py-4 flex items-center gap-4">
          <p className="flex-1 text-[15px] font-medium">
            {NAV_ITEMS.find((n) => n.id === activeView)?.label}
          </p>

          {(activeView === "monthly" || activeView === "payments") && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-[#161616] border border-white/[0.07] text-white text-[13px] rounded-lg px-3 py-1.5 outline-none cursor-pointer"
            >
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          )}

          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.07] text-gray-500 text-[13px] hover:text-white hover:border-white/20 transition-colors"
          >
            Log out
          </button>
        </header>

        {/* Body */}
        <div className="p-7 flex flex-col gap-6">

          {/* ── LIVE ── */}
          {activeView === "live" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  label="Total tips"
                  value={Object.entries(totalsByCurrency).map(([c, a]) => formatMoney(a, c)).join(" · ") || "₹0"}
                />
                <StatCard label="Supporters" value={supporters} />
              </div>

              <Panel title="New tips" accent>
                {newTips.length === 0
                  ? <Empty>Waiting for tips — new ones appear here instantly.</Empty>
                  : <ul className="p-3 space-y-2">
                      {newTips.map((tip) => (
                        <TipItem key={tip._id || tip.id} tip={tip} highlight onReplay={replayTip} />
                      ))}
                    </ul>
                }
              </Panel>

              <Panel title="Recent tips (last 10)">
                {oldTips.length === 0
                  ? <Empty>No past tips yet.</Empty>
                  : <ul className="p-3 space-y-2">
                      {oldTips.map((tip) => (
                        <TipItem key={tip._id || tip.id} tip={tip} onReplay={replayTip} />
                      ))}
                    </ul>
                }
              </Panel>
            </>
          )}

          {/* ── MONTHLY ── */}
          {activeView === "monthly" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  label="Monthly total"
                  value={Object.entries(monthlyTotalsByCurrency).map(([c, a]) => formatMoney(a, c)).join(" · ") || "₹0"}
                />
                <StatCard label="Tips" value={monthlyTips.length} />
              </div>

              <div className="bg-[#161616] border border-white/[0.07] rounded-xl overflow-hidden">
                {monthlyLoading ? (
                  <Empty>Loading…</Empty>
                ) : monthlyTips.length === 0 ? (
                  <Empty>No tips for this month.</Empty>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[13px]">
                      <thead>
                        <tr className="border-b border-white/[0.07]">
                          {["Name", "Message", "Date", "Amount"].map((h, i) => (
                            <th key={h} className={`px-4 py-3 text-[11px] font-medium text-gray-600 tracking-wide ${i === 3 ? "text-right" : "text-left"}`}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyTips.map((tip) => {
                          const style = getTipStyle(tip.amount);
                          return (
                            <tr key={tip._id || tip.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                              <td className="px-4 py-3 text-white font-medium">
                                <div className="flex items-center gap-2">
                                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
                                  {tip.name || "Anonymous"}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-white max-w-[200px]">
                                <div className="truncate">
                                  {tip.memeSound
                                    ? <span className="text-violet-400">🔊 {tip.memeSound}</span>
                                    : tip.message || "—"}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                                {tip.createdAt
                                  ? new Date(tip.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                                  : "—"}
                              </td>
                              <td className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${style.text}`}>
                                {formatMoney(tip.amount, tip.currency)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {activeView === "payments" && (
  <div className="max-w-3xl flex flex-col gap-6">

    {/* PAYMENT SETTINGS */}

    <div className="bg-[#161616] border border-white/[0.07] rounded-xl overflow-hidden">

      <div className="px-5 py-4 border-b border-white/[0.07]">
        <p className="text-[13px] font-medium text-white">
          Payout details
        </p>

        <p className="text-[11px] text-gray-600 mt-1">
          Add the UPI ID where you want to receive your payouts.
        </p>
      </div>

      <div className="p-5">

        <Field label="UPI ID">

          <div className="flex gap-2">

            <input
              value={upiId}
              onChange={(e) =>
                setUpiId(e.target.value)
              }
              placeholder="example@upi"
              className="flex-1 px-3.5 py-2.5 bg-[#111] border border-white/[0.07] rounded-lg text-[13px] text-white placeholder-gray-600 outline-none focus:border-white/20"
            />

            <button
              onClick={saveUpi}
              disabled={
                upiSaving ||
                !upiId.trim()
              }
              className="px-5 py-2.5 rounded-lg bg-white text-black text-[13px] font-medium hover:bg-gray-100 disabled:opacity-50"
            >
              {upiSaving
                ? "Saving..."
                : "Save"}
            </button>

          </div>

        </Field>

        {upiMessage && (
          <p
            className={`mt-3 text-[12px] ${
              upiMessage
                .toLowerCase()
                .includes("success")
                ? "text-green-400"
                : "text-red-400"
            }`}
          >
            {upiMessage}
          </p>
        )}

      </div>
    </div>


    {/* MONTHLY PAYOUT */}

    <div className="bg-[#161616] border border-white/[0.07] rounded-xl overflow-hidden">

      <div className="px-5 py-4 border-b border-white/[0.07] flex items-center">

        <div>
          <p className="text-[13px] font-medium text-white">
            Monthly payout
          </p>

          <p className="text-[11px] text-gray-600 mt-1">
            Your payout after Razorpay and ProTip fees.
          </p>
        </div>

      </div>


      {paymentLoading ? (
        <Empty>
          Loading payout...
        </Empty>
      ) : !paymentData ? (
        <Empty>
          No payout information available.
        </Empty>
      ) : (

        <div className="p-5 flex flex-col gap-3">

          <PaymentRow
            label="Total tips"
            value={paymentData.totalTips}
            plain
          />

          <PaymentRow
            label="Gross amount"
            value={formatMoney(
              paymentData.grossAmount,
              "INR"
            )}
          />

          <PaymentRow
            label={`Razorpay fee (${paymentData.rates?.razorpay ?? 2}%)`}
            value={`- ${formatMoney(
              paymentData.razorpayFee,
              "INR"
            )}`}
            negative
          />

          <PaymentRow
            label={`GST on Razorpay fee (${paymentData.rates?.razorpayGst ?? 18}%)`}
            value={`- ${formatMoney(
              paymentData.razorpayGst,
              "INR"
            )}`}
            negative
          />

          <PaymentRow
            label={`ProTip platform fee (${paymentData.rates?.platform ?? 5}%)`}
            value={`- ${formatMoney(
              paymentData.platformFee,
              "INR"
            )}`}
            negative
          />

          <div className="border-t border-white/[0.07] my-2" />

          <div className="flex items-center justify-between">

            <div>
              <p className="text-[12px] text-gray-500">
                You receive
              </p>

              <p className="text-[11px] text-gray-700 mt-1">
                Payout to {paymentData.upiId || "UPI not added"}
              </p>
            </div>

            <p className="text-[24px] font-semibold text-green-400">
              {formatMoney(
                paymentData.netAmount,
                "INR"
              )}
            </p>

          </div>

        </div>

      )}

    </div>

  </div>
)}

          {/* ── OVERLAYS ── */}
          {activeView === "overlays" && (
            <div className="flex flex-col gap-6 max-w-2xl">

              {/* Alert Overlay */}
              <OverlayCard
                title="Alert Overlay"
                description="Shows a pop-up on stream whenever a new tip comes in, with TTS and sound."
                icon="ti-bell"
                link={streamer ? `${window.location.origin}/${streamer.username}/alert` : null}
              />

              {/* Top Donators Overlay */}
              <OverlayCard
                title="Top Donators Overlay"
                description="Displays a live leaderboard of your top supporters on stream."
                icon="ti-trophy"
                link={streamer ? `${window.location.origin}/${streamer.username}/overlay/top-donators` : null}
              />

              {/* Goal Overlay */}
              <GoalOverlayCard
                streamer={streamer}
                goalName={goalName}
                setGoalName={setGoalName}
                goalTarget={goalTarget}
                setGoalTarget={setGoalTarget}
                goalMessage={goalMessage}
                goalLoading={goalLoading}
                resetGoal={resetGoal}
                createGoal={createGoal}
              />

            </div>
          )}

          {/* ── MEME SOUNDS ── */}
          {activeView === "sounds" && (
            <div className="flex flex-col gap-6 max-w-3xl">

              {/* Upload Card */}
              <div className="bg-[#161616] border border-white/[0.07] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-white/[0.07]">
                  <p className="text-[13px] font-medium text-white flex items-center gap-2">
                    <i className="ti ti-upload text-purple-400" />
                    Upload Custom Meme Sound
                  </p>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Upload your own audio clip (.mp3, .wav, .ogg, .m4a up to 6MB).
                    It will be immediately available for your tippers to choose on your tip page!
                  </p>
                </div>

                <form onSubmit={handleUploadSound} className="p-5 flex flex-col gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-1.5 font-medium">
                        Sound Name
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={uploadName}
                        onChange={(e) => setUploadName(e.target.value)}
                        placeholder="e.g. My Epic Laugh"
                        className="w-full px-3 py-2 bg-[#111] border border-white/[0.07] rounded-lg text-[13px] text-white placeholder-gray-600 outline-none focus:border-purple-500/50"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-gray-400 mb-1.5 font-medium">
                        Audio File
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".mp3,.wav,.ogg,.m4a,.aac,.webm,audio/*"
                        onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                        className="w-full px-2 py-1.5 bg-[#111] border border-white/[0.07] rounded-lg text-[12px] text-gray-300 file:mr-2.5 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-purple-600 file:text-white hover:file:bg-purple-700 cursor-pointer"
                      />
                    </div>
                  </div>

                  {uploadError && (
                    <p className="text-[12px] text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-lg">
                      {uploadError}
                    </p>
                  )}

                  {uploadSuccess && (
                    <p className="text-[12px] text-green-400 bg-green-500/10 border border-green-500/20 px-3 py-2 rounded-lg">
                      {uploadSuccess}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={uploading || !uploadFile}
                      className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white text-[12px] font-semibold transition disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {uploading ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Uploading…
                        </>
                      ) : (
                        <>
                          <span>⬆</span> Upload Sound
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>

              {/* Custom Sounds (if any) */}
              {customSounds.length > 0 && (
                <div className="bg-[#161616] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-white/[0.07] flex items-center justify-between">
                    <div>
                      <p className="text-[13px] font-medium text-white flex items-center gap-2">
                        <span>🎙️</span> Your Uploaded Sounds
                        <span className="text-[10px] font-semibold bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full border border-purple-500/30">
                          {customSounds.length}
                        </span>
                      </p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        These are custom sounds you uploaded. Check to enable them on your tip page.
                      </p>
                    </div>
                  </div>

                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {customSounds.map((sound) => {
                      const enabled = enabledSoundIds.includes(sound.id);
                      const isDeleting = deletingId === sound.id;

                      return (
                        <div
                          key={sound.id}
                          className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                            enabled
                              ? "border-purple-500/50 bg-purple-500/10"
                              : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04]"
                          }`}
                          onClick={() => toggleSound(sound.id)}
                        >
                          {/* Checkbox */}
                          <div
                            className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center transition-colors ${
                              enabled
                                ? "bg-purple-500 border-purple-500"
                                : "border-gray-600"
                            }`}
                          >
                            {enabled && (
                              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                                <path d="M2 5L4 7L8 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            )}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <p className="text-[12px] font-medium text-white truncate">
                              {sound.name}
                            </p>
                            <span className="text-[10px] text-purple-400">Custom Upload</span>
                          </div>

                          {/* Preview */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              previewSound(sound.file);
                            }}
                            className="shrink-0 w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.15] flex items-center justify-center transition-colors text-[11px] text-white"
                            title="Preview sound"
                          >
                            ▶
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCustomSound(sound.id);
                            }}
                            className="shrink-0 w-7 h-7 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center transition-colors text-[11px]"
                            title="Delete custom sound"
                          >
                            {isDeleting ? "…" : "✕"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Master Sounds Catalogue */}
              <div className="bg-[#161616] border border-white/[0.07] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-white flex items-center gap-2">
                      <span>🔊</span> Platform Meme Sounds
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Select which built-in meme sounds to display on your page.
                    </p>
                  </div>

                  <span className="text-[11px] text-gray-500">
                    {enabledSoundIds.length} enabled in total
                  </span>
                </div>

                <div className="px-5 py-3 flex items-center gap-3 border-b border-white/[0.07]">
                  <button
                    type="button"
                    onClick={selectAllSounds}
                    className="px-3 py-1.5 rounded-lg border border-white/[0.07] text-[12px] text-gray-400 hover:text-white hover:border-white/20 transition-colors"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={deselectAllSounds}
                    className="px-3 py-1.5 rounded-lg border border-white/[0.07] text-[12px] text-gray-400 hover:text-white hover:border-white/20 transition-colors"
                  >
                    Deselect All
                  </button>
                </div>

                {/* Sound Grid */}
                <div className="p-5">
                  {soundsLoading ? (
                    <p className="text-[13px] text-gray-600 py-4">Loading sounds…</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {masterSounds.map((sound) => {
                        const enabled = enabledSoundIds.includes(sound.id);
                        return (
                          <div
                            key={sound.id}
                            className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                              enabled
                                ? "border-purple-500/50 bg-purple-500/10"
                                : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04]"
                            }`}
                            onClick={() => toggleSound(sound.id)}
                          >
                            {/* Checkbox */}
                            <div
                              className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center transition-colors ${
                                enabled
                                  ? "bg-purple-500 border-purple-500"
                                  : "border-gray-600"
                              }`}
                            >
                              {enabled && (
                                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                                  <path d="M2 5L4 7L8 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              )}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] font-medium text-white truncate">
                                {sound.name}
                              </p>
                            </div>

                            {/* Preview */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                previewSound(sound.file);
                              }}
                              className="shrink-0 w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.15] flex items-center justify-center transition-colors"
                              title="Preview"
                            >
                              <span className="text-[12px]">▶</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Save */}
                <div className="px-5 py-4 border-t border-white/[0.07] flex items-center gap-3">
                  <button
                    type="button"
                    onClick={saveSounds}
                    disabled={soundsSaving}
                    className="px-5 py-2.5 rounded-lg bg-white text-black text-[13px] font-medium hover:bg-gray-100 disabled:opacity-50 transition-colors"
                  >
                    {soundsSaving ? "Saving…" : "Save Changes"}
                  </button>

                  {soundsMessage && (
                    <p
                      className={`text-[12px] ${
                        soundsMessage.toLowerCase().includes("success")
                          ? "text-green-400"
                          : "text-red-400"
                      }`}
                    >
                      {soundsMessage}
                    </p>
                  )}
                </div>
              </div>

              {/* Tip Page Link Card */}
              {streamer && (
                <div className="bg-[#161616] border border-white/[0.07] rounded-xl p-5 flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-white">Your Tip Page</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      View your specific tip page to test your selected and uploaded meme sounds.
                    </p>
                  </div>
                  <a
                    href={`/${streamer.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-lg bg-white/10 text-white text-[12px] font-medium hover:bg-white/20 transition-colors flex items-center gap-1.5"
                  >
                    Open Tip Page ↗
                  </a>
                </div>
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  );
};

/* ================================
   TIP ITEM
================================ */

const TipItem = ({ tip, highlight, onReplay }) => {
  const [isActive, setIsActive] = useState(highlight);
  const style = getTipStyle(tip.amount);

  useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setIsActive(false), 20000);
    return () => clearTimeout(timer);
  }, [highlight]);

  return (
    <li className={`grid grid-cols-[1fr_1fr_auto_auto] items-center gap-3 px-4 py-3 rounded-xl border ${style.bg} ${style.border} ${isActive ? "animate-pulse" : ""}`}>

      {/* Name */}
      <div className="flex items-center gap-2 min-w-0">
        <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
        <span className="text-[13px] font-medium text-white truncate">
          {tip.name || "Anonymous"}
        </span>
      </div>

      {/* Message */}
      <div className="text-[13px] text-white truncate min-w-0 text-center">
        {tip.memeSound
          ? <span className="text-violet-400">🔊 {tip.memeSound}</span>
          : tip.message || "No message"}
      </div>

      {/* Replay */}
      <button
        onClick={() => onReplay(tip._id || tip.id)}
        className="px-3 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-600 text-white text-[12px] font-semibold transition-colors whitespace-nowrap"
        title="Replay this tip on stream"
      >
        ↻ Replay
      </button>

      {/* Amount */}
      <span className={`text-[15px] font-bold whitespace-nowrap text-right min-w-[80px] ${style.text}`}>
        {formatMoney(tip.amount, tip.currency)}
      </span>
    </li>
  );
};

/* ================================
   SMALL COMPONENTS
================================ */

const StatCard = ({ label, value }) => (
  <div className="bg-[#161616] border border-white/[0.07] rounded-xl px-5 py-4">
    <p className="text-[11px] text-gray-600 mb-1.5 tracking-wide">{label}</p>
    <p className="text-[22px] font-medium tracking-tight text-white break-all">{value}</p>
  </div>
);

const Panel = ({ title, children, accent }) => (
  <div className="bg-[#161616] border border-white/[0.07] rounded-xl overflow-hidden">
    <div className={`px-5 py-3 border-b border-white/[0.07] text-[12px] font-medium tracking-wide ${accent ? "text-green-400" : "text-gray-500"}`}>
      {title}
    </div>
    {children}
  </div>
);

const Empty = ({ children }) => (
  <p className="px-5 py-7 text-[13px] text-gray-600">{children}</p>
);

const Field = ({ label, children }) => (
  <div>
    <label className="block text-[11px] text-gray-600 mb-1.5 tracking-wide">{label}</label>
    {children}
  </div>
);

/* ================================
   OVERLAY COMPONENTS
================================ */

const GoalOverlayCard = ({ streamer, goalName, setGoalName, goalTarget, setGoalTarget, goalMessage, goalLoading, resetGoal, createGoal }) => {
  const [visible, setVisible] = useState(false);
  const link = streamer ? `${window.location.origin}/${streamer.username}/overlay/goal` : null;

  return (
    <div className="bg-[#161616] border border-white/[0.07] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-white/[0.07] flex items-center gap-3">
        <i className="ti ti-target text-base text-gray-500" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-medium text-white">Goal Overlay</p>
          <p className="text-[11px] text-gray-600 mt-0.5">Shows a progress bar toward your current fundraising goal.</p>
        </div>
        <button
          onClick={() => setVisible((v) => !v)}
          className="shrink-0 p-1.5 rounded-lg text-gray-600 hover:text-white hover:bg-white/[0.06] transition-colors"
          title={visible ? "Hide link" : "Show link"}
        >
          <EyeIcon visible={visible} />
        </button>
      </div>

      <div className="px-5 py-4 border-b border-white/[0.07]">
        <OverlayLink link={link} visible={visible} />
      </div>

      <div className="px-5 py-5 flex flex-col gap-4">
        <p className="text-[11px] text-gray-600 tracking-wide">Set goal</p>

        <Field label="Goal name">
          <input
            value={goalName}
            onChange={(e) => setGoalName(e.target.value)}
            placeholder="Example: New PC Setup"
            className="w-full px-3.5 py-2.5 bg-[#111] border border-white/[0.07] rounded-lg text-[13px] text-white placeholder-gray-600 outline-none focus:border-white/20"
          />
        </Field>

        <Field label="Target amount">
          <input
            type="number"
            value={goalTarget}
            onChange={(e) => setGoalTarget(e.target.value)}
            placeholder="Example: 10000"
            className="w-full px-3.5 py-2.5 bg-[#111] border border-white/[0.07] rounded-lg text-[13px] text-white placeholder-gray-600 outline-none focus:border-white/20"
          />
        </Field>

        {goalMessage && (
          <p className={`text-[13px] ${
            goalMessage.toLowerCase().includes("success") ? "text-green-400" : "text-red-400"
          }`}>
            {goalMessage}
          </p>
        )}

        <div className="flex gap-2.5">
          <button
            onClick={resetGoal}
            disabled={goalLoading}
            className="flex-1 py-2.5 rounded-lg border border-red-500/30 text-red-400 text-[13px] font-medium hover:bg-red-500/10 disabled:opacity-50 transition-colors"
          >
            {goalLoading ? "Please wait..." : "Reset Goal"}
          </button>
          <button
            onClick={createGoal}
            disabled={goalLoading}
            className="flex-[2] py-2.5 rounded-lg bg-white text-[#0e0e0e] text-[13px] font-medium hover:bg-gray-100 disabled:opacity-50 transition-colors"
          >
            {goalLoading ? "Saving..." : "Save Goal"}
          </button>
        </div>
      </div>
    </div>
  );
};

const EyeIcon = ({ visible }) =>
  visible ? (
    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );

const OverlayLink = ({ link, visible }) => {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    if (!link) return;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 px-3 py-2 bg-[#111] border border-white/[0.07] rounded-lg text-[12px] text-gray-500 truncate font-mono">
        {!link
          ? "Log in to see your link"
          : visible
          ? link
          : "••••••••••••••••••••••••••••••••"}
      </div>
      <button
        onClick={copy}
        disabled={!link}
        className="shrink-0 px-3 py-2 rounded-lg border border-white/[0.07] text-[12px] text-gray-400 hover:text-white hover:border-white/20 disabled:opacity-40 transition-colors whitespace-nowrap"
      >
        {copied ? "Copied!" : "Copy"}
      </button>
    </div>
  );
};

const OverlayCard = ({ title, description, icon, link }) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="bg-[#161616] border border-white/[0.07] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-white/[0.07] flex items-center gap-3">
        <i className={`ti ${icon} text-base text-gray-500`} aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-medium text-white">{title}</p>
          <p className="text-[11px] text-gray-600 mt-0.5">{description}</p>
        </div>
        <button
          onClick={() => setVisible((v) => !v)}
          className="shrink-0 p-1.5 rounded-lg text-gray-600 hover:text-white hover:bg-white/[0.06] transition-colors"
          title={visible ? "Hide link" : "Show link"}
        >
          <EyeIcon visible={visible} />
        </button>
      </div>
      <div className="px-5 py-4">
        <OverlayLink link={link} visible={visible} />
      </div>
    </div>
  );
};

const PaymentRow = ({
  label,
  value,
  negative,
  plain,
}) => (
  <div className="flex items-center justify-between py-2">

    <span className="text-[12px] text-gray-500">
      {label}
    </span>

    <span
      className={`text-[13px] font-medium ${
        negative
          ? "text-red-400"
          : plain
          ? "text-white"
          : "text-gray-300"
      }`}
    >
      {value}
    </span>

  </div>
);

export default TipsDashboard;