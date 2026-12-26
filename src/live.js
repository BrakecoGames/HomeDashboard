// Live beeld met geluid (WebRTC), rechtstreeks van de eigen Home Assistant naar dit apparaat.
import { session } from './store.js';

// on: playing() beeld loopt, failed() lukt niet of viel weg, sound(ok) of de camera geluid meestuurt.
// Geeft een functie terug die alles stopt.
export function startLive(id, video, on) {
  let pc, unsub, sid = null, over = false, checked = false, timer; const wait = [];
  const stop = () => {
    if (over) return; over = true; clearTimeout(timer); clearInterval(probe); video.onplaying = null; video.srcObject = null;
    pc?.close(); unsub?.().catch(() => {});
  };
  const fail = () => { if (over) return; stop(); on.failed(); };
  let probe;
  const give = (candidate) => session.ask({ type: 'camera/webrtc/candidate', entity_id: id, session_id: sid, candidate }).catch(() => {});

  async function listen() { // komt er echt geluid binnen? Pas na een paar seconden zeker.
    let n = 0;
    probe = setInterval(async () => {
      if (over) return; let bytes = 0;
      try { (await pc.getStats()).forEach((s) => { if (s.type === 'inbound-rtp' && s.kind === 'audio') bytes += s.bytesReceived ?? 0; }); } catch { return; }
      if (over || checked) return;
      if (bytes > 0 || ++n >= 6) { checked = true; clearInterval(probe); on.sound(bytes > 0); }
    }, 1000);
  }

  (async () => {
    const can = await session.ask({ type: 'camera/capabilities', entity_id: id });
    if (over) return; if (!can?.frontend_stream_types?.includes('web_rtc') || !window.RTCPeerConnection) return fail();
    const set = await session.ask({ type: 'camera/webrtc/get_client_config', entity_id: id }); if (over) return;
    pc = new RTCPeerConnection(set?.configuration); if (set?.dataChannel) pc.createDataChannel(set.dataChannel);
    const stream = new MediaStream(); video.srcObject = stream;
    pc.addTransceiver('audio', { direction: 'recvonly' }); pc.addTransceiver('video', { direction: 'recvonly' });
    pc.ontrack = (e) => { stream.addTrack(e.track); };
    pc.onicecandidate = (e) => { if (!e.candidate?.candidate) return; const c = e.candidate.toJSON(); if (sid) give(c); else wait.push(c); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') fail(); else if (pc.connectionState === 'disconnected') { clearTimeout(timer); timer = setTimeout(fail, 5000); } else if (pc.connectionState === 'connected' && video.videoWidth) clearTimeout(timer); };
    video.onplaying = () => { if (over || !video.videoWidth) return; clearTimeout(timer); on.playing(); if (!probe) listen(); };
    video.onresize = video.onplaying;
    timer = setTimeout(fail, 15000);
    await pc.setLocalDescription(await pc.createOffer()); if (over) return;
    let ready; const answered = new Promise((r) => { ready = r; }); // kandidaten pas toevoegen na het antwoord
    const off = await session.follow({ type: 'camera/webrtc/offer', entity_id: id, offer: pc.localDescription.sdp }, async (m) => {
      if (over) return;
      try {
        if (m.type === 'session') { sid = m.session_id; wait.splice(0).forEach(give); }
        else if (m.type === 'answer') { await pc.setRemoteDescription({ type: 'answer', sdp: m.answer }); ready(); }
        else if (m.type === 'candidate') { await answered; if (!over) await pc.addIceCandidate(typeof m.candidate === 'string' ? { candidate: m.candidate, sdpMid: '0' } : m.candidate); }
        else if (m.type === 'error') fail();
      } catch { if (m.type !== 'candidate') fail(); }
    }, { resubscribe: false }); // na een verbroken verbinding hoort er een nieuw aanbod bij
    if (over) off().catch(() => {}); else unsub = off;
  })().catch(fail);
  return stop;
}
