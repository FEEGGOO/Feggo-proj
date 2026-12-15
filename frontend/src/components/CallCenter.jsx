import { useCallback, useEffect, useRef, useState } from "react";
import api, { errMsg } from "../services/api.js";
import Avatar from "./Avatar.jsx";
import Icon from "./Icons.jsx";


/** Browser-to-browser WebRTC calls. Flask carries only call state and SDP/ICE signalling. */
export default function CallCenter() {
  const [call, setCall] = useState(null);
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [remoteStream, setRemoteStream] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const peerRef = useRef(null);
  const localRef = useRef(null);
  const callRef = useRef(null);
  const lastSignalRef = useRef(0);
  const pendingCandidatesRef = useRef([]);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const localVideoRef = useRef(null);
  const processingRef = useRef(false);

  const updateCall = useCallback((next) => {
    callRef.current = next;
    setCall(next);
  }, []);

  useEffect(() => () => {
    const current = callRef.current;
    if (current?.id) api.post(`/calls/${current.id}/end`).catch(() => {});
    peerRef.current?.close();
    localRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const cleanup = useCallback(async (notify = false) => {
    const current = callRef.current;
    if (notify && current?.id) {
      try { await api.post(`/calls/${current.id}/end`); } catch { /* already ended */ }
    }
    if (peerRef.current) {
      peerRef.current.ontrack = null;
      peerRef.current.onicecandidate = null;
      peerRef.current.close();
      peerRef.current = null;
    }
    if (localRef.current) {
      localRef.current.getTracks().forEach((track) => track.stop());
      localRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setCameraOff(false);
    lastSignalRef.current = 0;
    pendingCandidatesRef.current = [];
    processingRef.current = false;
    updateCall(null);
  }, [updateCall]);

  const sendSignal = useCallback(async (callId, kind, payload) => {
    await api.post(`/calls/${callId}/signals`, { kind, payload });
  }, []);

  const connectPeer = useCallback(async (current, initiator) => {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      throw new Error("This browser does not support secure audio/video calling. Try an updated browser over HTTPS.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: current.mode === "video" ? { facingMode: "user" } : false,
    });
    localRef.current = stream;
    setLocalStream(stream);
    const { data: iceConfig } = await api.get("/calls/ice-servers");
    const pc = new RTCPeerConnection({ iceServers: iceConfig.ice_servers });
    peerRef.current = pc;
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.ontrack = (event) => {
      const incoming = event.streams?.[0];
      if (incoming) setRemoteStream(incoming);
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) sendSignal(current.id, "ice-candidate", event.candidate.toJSON()).catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (["failed", "disconnected"].includes(pc.connectionState)) {
        setError("Connection interrupted. Check your network and try again.");
      }
    };
    if (initiator) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendSignal(current.id, "offer", { type: offer.type, sdp: offer.sdp });
    }
  }, [sendSignal]);

  const startCall = useCallback(async (userId, mode = "video") => {
    if (callRef.current) return;
    setError("");
    try {
      const { data } = await api.post("/calls", { user_id: userId, mode });
      updateCall(data.call);
      await connectPeer(data.call, true);
      updateCall({ ...data.call, peerReady: true });
    } catch (e) {
      setError(e.name === "NotAllowedError" ? "Allow camera and microphone access to place a call." : errMsg(e));
      if (callRef.current?.id) await cleanup(true);
    }
  }, [cleanup, connectPeer, updateCall]);

  const declineCall = useCallback(async () => {
    const current = callRef.current;
    if (current?.id) {
      try { await api.post(`/calls/${current.id}/decline`); } catch { /* call may have expired */ }
    }
    await cleanup(false);
  }, [cleanup]);

  const answerCall = useCallback(async () => {
    const current = callRef.current;
    if (!current || current.direction !== "incoming") return;
    setError("");
    try {
      await api.post(`/calls/${current.id}/answer`);
      await connectPeer(current, false);
      updateCall({ ...current, status: "active", peerReady: true });
    } catch (e) {
      setError(e.name === "NotAllowedError" ? "Allow camera and microphone access to answer." : errMsg(e));
      await cleanup(true);
    }
  }, [cleanup, connectPeer, updateCall]);

  // A profile's call controls dispatch this event so there is one shared call surface.
  useEffect(() => {
    const handler = (event) => startCall(event.detail.userId, event.detail.mode);
    window.addEventListener("start-family-call", handler);
    return () => window.removeEventListener("start-family-call", handler);
  }, [startCall]);

  // Poll for incoming calls and remote hang-ups. The media itself is peer-to-peer.
  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      if (stopped) return;
      try {
        const { data } = await api.get("/calls");
        if (stopped) return;
        const current = callRef.current;
        if (current) {
          const match = data.calls.find((item) => item.id === current.id);
          if (!match) await cleanup(false);
        } else {
          const incoming = data.calls.find((item) => item.direction === "incoming" && item.status === "ringing");
          if (incoming) updateCall(incoming);
        }
      } catch { /* transient network errors are retried on the next poll */ }
    };
    poll();
    const timer = window.setInterval(poll, 2200);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [cleanup, updateCall]);

  // Consume remote SDP/ICE messages in sequence.
  useEffect(() => {
    if (!call?.id || !peerRef.current) return undefined;
    let stopped = false;
    const pollSignals = async () => {
      if (stopped || processingRef.current) return;
      processingRef.current = true;
      try {
        const { data } = await api.get(`/calls/${call.id}/signals`, { params: { after: lastSignalRef.current } });
        for (const signal of data.signals) {
          if (stopped) break;
          lastSignalRef.current = signal.id;
          const pc = peerRef.current;
          if (!pc) break;
          if (signal.kind === "answer" && call.direction === "outgoing" && !pc.currentRemoteDescription) {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
            for (const candidate of pendingCandidatesRef.current) await pc.addIceCandidate(candidate);
            pendingCandidatesRef.current = [];
          } else if (signal.kind === "offer" && call.direction === "incoming" && !pc.currentRemoteDescription) {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await sendSignal(call.id, "answer", { type: answer.type, sdp: answer.sdp });
            for (const candidate of pendingCandidatesRef.current) await pc.addIceCandidate(candidate);
            pendingCandidatesRef.current = [];
          } else if (signal.kind === "ice-candidate") {
            const candidate = new RTCIceCandidate(signal.payload);
            if (pc.remoteDescription) await pc.addIceCandidate(candidate);
            else pendingCandidatesRef.current.push(candidate);
          }
        }
      } catch { /* polling retries; a dropped packet is not fatal */ }
      finally { processingRef.current = false; }
    };
    const timer = window.setInterval(pollSignals, 800);
    pollSignals();
    return () => { stopped = true; window.clearInterval(timer); };
  }, [call?.id, call?.direction, call?.peerReady, sendSignal]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) remoteVideoRef.current.srcObject = remoteStream;
    if (remoteAudioRef.current && remoteStream) remoteAudioRef.current.srcObject = remoteStream;
  }, [remoteStream, call?.status]);
  useEffect(() => {
    if (localVideoRef.current && localStream) localVideoRef.current.srcObject = localStream;
  }, [localStream, call?.status]);

  if (!call) return error ? <div className="call-toast" role="status">{error}<button onClick={() => setError("")} aria-label="Dismiss">×</button></div> : null;
  const incoming = call.direction === "incoming" && call.status === "ringing";
  const other = call.other_user || {};
  const toggleMute = () => {
    localRef.current?.getAudioTracks().forEach((track) => { track.enabled = muted; });
    setMuted((value) => !value);
  };
  const toggleCamera = () => {
    localRef.current?.getVideoTracks().forEach((track) => { track.enabled = cameraOff; });
    setCameraOff((value) => !value);
  };

  return (
    <div className={`call-overlay ${incoming ? "incoming" : ""}`} role="dialog" aria-modal="true" aria-label="Family call">
      <div className="call-window">
        <div className="call-topline"><span className="call-live-dot" /> {incoming ? "Incoming call" : call.status === "active" ? "Connected" : "Calling…"}<button onClick={() => cleanup(true)} aria-label="Close call"><Icon name="x" /></button></div>
        {call.mode === "audio" && !incoming && <audio ref={remoteAudioRef} autoPlay playsInline style={{ display: "none" }} />}
        {call.mode === "video" && !incoming && <div className="call-video-stage">
          {remoteStream ? <video ref={remoteVideoRef} autoPlay playsInline className="remote-video" /> : <div className="call-waiting"><Avatar user={other} size={88} /><h2>{other.full_name || other.username}</h2><p>Waiting for them to join…</p></div>}
          {localStream && <video ref={localVideoRef} autoPlay muted playsInline className="local-video" />}
        </div>}
        {(incoming || call.mode === "audio") && <div className="call-person"><Avatar user={other} size={92} ring /><h2>{other.full_name || other.username}</h2><p>{incoming ? "is calling you" : call.mode === "audio" ? "Audio call" : "Video call"}</p></div>}
        {error && <p className="call-error">{error}</p>}
        <div className="call-controls">
          {incoming ? <>
            <button className="call-control decline" onClick={declineCall} aria-label="Decline call"><Icon name="phone-off" size={21} /></button>
            <button className="call-control accept" onClick={answerCall} aria-label="Answer call"><Icon name="phone" size={21} /></button>
          </> : <>
            <button className={`call-control ${muted ? "selected" : ""}`} onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}><Icon name={muted ? "mic-off" : "mic"} /></button>
            {call.mode === "video" && <button className={`call-control ${cameraOff ? "selected" : ""}`} onClick={toggleCamera} aria-label={cameraOff ? "Turn camera on" : "Turn camera off"}><Icon name={cameraOff ? "video-off" : "video"} /></button>}
            <button className="call-control decline" onClick={() => cleanup(true)} aria-label="End call"><Icon name="phone-off" size={21} /></button>
          </>}
        </div>
        <small className="call-encryption-note">Calls use your browser’s WebRTC connection. Camera and microphone permissions are required.</small>
      </div>
    </div>
  );
}
