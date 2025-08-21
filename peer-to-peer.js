const localVideoStream = document.getElementById("localVideo");
const remoteVideoStream = document.getElementById("remoteVideo");
const joinButton = document.getElementById("join");

const socket = new WebSocket("ws://127.0.0.1:8000/ws/video/room_2_2/");

let pc;
let localStream;

const ICE_CONFIG = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};
const constraint = { video: true, audio: true };

const offerOptions = {
  offerToReceiveAudio: 1,
  offerToReceiveVideo: 1,
};

joinButton.onclick = async () => {
  console.log("Clicked");
  try {
    const st = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    localStream = st;
    localVideoStream.srcObject = st;

    socket.send(JSON.stringify({ type: "new-peer" }));
    // await createPeerConnection();
  } catch (e) {
    console.log(e);
  }
};

socket.onopen = () => {
  console.log(" Ws Connected");
  socket.send(JSON.stringify({ type: "joint" }));
};

socket.onmessage = (event) => {
  console.log("Received:", event.data);
  const msg = JSON.parse(event.data);

  switch (msg.type) {
    case "new-peer":
      console.log("new peer initiated the call");
      if (pc) {
        console.log("already in call, ignoring");
        return;
      }
      makecall();
      break;

    case "offer":
      console.log("Received offer");
      handleOffer(msg);
      break;
    case "joint":
      console.log("Received joint");
      break;
    case "answer":
      console.log("Before setRemote:", pc.signalingState);
      handleAnswer(msg);
      console.log("Before setRemote:", pc.signalingState);
      break;
    case "candidate":
      console.log("candidate");
      handleCandidate(msg);

      break;
  }
};

async function handleOffer(offer) {
  if (pc) {
    console.error("existing peerconnection");
    return;
  }
  await createPeerConnection();

  await pc.setRemoteDescription(offer);

  const answer = await pc.createAnswer();

 
  await pc.setLocalDescription(answer);
  socket.send(JSON.stringify(answer));

}

async function handleAnswer(answer) {
  if (!pc) {
    console.error("no peerconnection");
    return;
  }
  await pc.setRemoteDescription(answer);
}

async function handleCandidate(candidate) {
  if (!pc) {
    console.error("no peerconnection");
    return;
  }
  if (!candidate.candidate) {
    console.log("candidate is null");
    await pc.addIceCandidate(null);
  } else {
    console.log("candidate is not null");
    await pc.addIceCandidate(candidate);
  }
}

const createPeerConnection = async () => {
  console.log("peer creating");
  pc = new RTCPeerConnection(ICE_CONFIG);
  pc.onicecandidate = (e) => {
    const message = {
      type: "candidate",
      candidate: null,
    };
    if (e.candidate) {
      console.log("icee candidate------", e);
      message.candidate = e.candidate.candidate;
      message.sdpMid = e.candidate.sdpMid;
      message.sdpMLineIndex = e.candidate.sdpMLineIndex;
    }
    socket.send(JSON.stringify(message));
  };
  pc.ontrack = (e) => (remoteVideoStream.srcObject = e.streams[0]);
  localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
};

async function makecall() {
  console.log("making call");
  await createPeerConnection();

  const offer = await pc.createOffer(offerOptions);
 
  await pc.setLocalDescription(offer);

  socket.send(JSON.stringify(offer));
}

socket.onclose = () => {
  console.log("Connection closed");
};

socket.onerror = (error) => {
  console.error("Error:", error);
};
