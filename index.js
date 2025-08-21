// index.js

// --- Config ---
const ROOM_NAME = "room_2_2";
const WS_URL = 'ws://192.168.12.1:8000/ws/video/room_2_2/' //`ws://${window.location.host}/ws/video/${ROOM_NAME}/`;
//const WS_URL = 'ws://127.0.0.1:8000/ws/video/room_2_2/'
const ICE_CONFIG = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
};

// peer--- State ---
const usernameInput = document.getElementById("username");
let username = null;
let ws = null;
// const ws = new WebSocket(WS_URL);
const peers = {};  // { peerName: RTCPeerConnection }

// Get elements
const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");

// Local media
let localStream = null;
navigator.mediaDevices.getUserMedia({ video: true, audio: true })
  .then(stream => {
    localStream = stream;
    localVideo.srcObject = stream;
  })
  .catch(err => console.error("getUserMedia error:", err));

// --- Helpers ---
function sendSignal(action, message, targetChannel = null) {
    console.log("send signal callled",ws)

  ws.send(JSON.stringify({
    action,
    peer: username,
    message,
    target: targetChannel   // optional: you can extend to address specific channels
  }));
}

function createPeerConnection(peerName, senderChannel) {
  const pc = new RTCPeerConnection(ICE_CONFIG);
  peers[peerName] = { pc, senderChannel };

  console.warn("pC------", pc)
  console.log("conosole---",peers)
  // Add local tracks
  localStream.getTracks().forEach(t => pc.addTrack(t, localStream));

  // When ICE candidate found, send it
  pc.onicecandidate = e => {
    if (e.candidate) {
      console.log("sending ice -candidate-----------")
      sendSignal("ice-candidate", { 
        candidate: e.candidate 
      }, senderChannel);
    }
  };

  // When remote track arrives, attach to <video>
  const remoteStream = new MediaStream();
  remoteVideo.srcObject = remoteStream;
  pc.ontrack = e => remoteStream.addTrack(e.track);

  return pc;
}

// --- Signal Handlers ---

async function handleNewPeer(peerName, senderChannel) {
  // create and send an offer
  const { pc } = (peers[peerName] = {});
  const newPc = createPeerConnection(peerName, senderChannel);

  const offer = await newPc.createOffer();
  await newPc.setLocalDescription(offer);
    console.log("offferr ->", offer)
  sendSignal("new-offer", { sdp: newPc.localDescription }, senderChannel);
}

async function handleOffer(data, peerName, senderChannel) {
  const pc = createPeerConnection(peerName, senderChannel);

  await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);

  sendSignal("new-answer", { sdp: pc.localDescription }, senderChannel);
}

async function handleAnswer(data, peerName) {
  const { pc } = peers[peerName];

  await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
}

async function handleIceCandidate(data, peerName) {
  const { pc } = peers[peerName];
  if (pc) {
    await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
  }
}

// --- WebSocket Lifecycle ---

document.getElementById("join").onclick = () => {
  username = usernameInput.value.trim();
  if (!username) return alert("Enter a username");

  ws = new WebSocket(WS_URL);

  ws.onopen = () => {
    console.log("WebSocket open");
    // announce yourself
    sendSignal("new-peer", {});
  };

  ws.onmessage = async e => {
    console.log("from server on message", e.data)
    const { action, peer, message, sender_channel_name } = JSON.parse(e.data);

    // ignore our own signals
    if (sender_channel_name === ws.channelName) { console.log("same channel name") ; return}
    if (peer === username) {console.log("same username as peer"); return};

    switch (action) {
      case "new-peer":
        handleNewPeer(peer, sender_channel_name);
        console.log("reached att neew peer case!")
        break;
      case "new-offer":
        await handleOffer(message, peer, sender_channel_name);
        console.log("reached att neew offer case!")
        break;
      case "new-answer":
        await handleAnswer(message, peer);
        console.log("reached att neew answer case!")
        break;

      case "ice-candidate":
        await handleIceCandidate(message, peer);
        console.log("reached att neew ice-candidate case!")
        break;
      default:
        console.warn("Unknown action:", action);
    }
  };

  ws.onerror = console.error;
  ws.onclose = e => console.log("WebSocket closed:", e);
};
