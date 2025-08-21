
const localVideo  = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");
const joinBtn     = document.getElementById("join");
const acceptBtn   = document.getElementById("accept");

const ICE_CONFIG = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

const ws = new BroadcastChannel('test')

let offerSdp

ws.onmessage = ({data}) => {
    console.log(data)
    const msg = JSON.parse(data)
    switch(msg.type){
        case 'offer':
            console.log('got offer')
            handleOffer(msg)
            // offerSdp = msg
            break
        case 'answer':
            console.log('got answer')
            handleAnswer(msg)
            break
        case 'ice-caller':
            console.log('got ice-caller')
            callee.addIceCandidate(msg.candidate)
            break
        case 'ice-callee':
            console.log('got ice-callee')
            caller.addIceCandidate(msg.candidate)
            break
    }
}

const caller = new RTCPeerConnection(ICE_CONFIG);
const callee = new RTCPeerConnection(ICE_CONFIG);

caller.ontrack = (t) => {remoteVideo.srcObject = t.streams[0]}
caller.onconnectionstatechange = () => {
    console.log("Caller connection state:", caller.connectionState);
    if (caller.connectionState === "connected") {
      console.log("🎉 Caller P2P connection established");
    }
  };
  
  callee.onconnectionstatechange = () => {
    console.log("Callee connection state:", callee.connectionState);
    if (callee.connectionState === "connected") {
      console.log("🎉 Callee P2P connection established");
    }
  };

  // Caller ICE handler
caller.onicecandidate = ({ candidate }) => {
    if (candidate) {
      const msg = {'type': "ice-caller", candidate}
      ws.postMessage(JSON.stringify(msg))
      console.log("Callee candidate found",msg )
    }else{
        console.log("no ice for caller")
    }
  };
  
  // Callee ICE handler
  callee.onicecandidate = (e) => {
    console.log(e)
    if (e.candidate) {
     const msg = {'type': "ice-callee", 'candidate':e.candidate}
      ws.postMessage(JSON.stringify(msg))
      console.log("Callee candidate found", )
    }else{
        console.log("no ice for calleee")
    }
  };

 

  joinBtn.onclick = async () => {
    localStream = await navigator.mediaDevices.getUserMedia({audio:true, video:true})
    localStream.getTracks().forEach(t => caller.addTrack(t, localStream));
    
    console.log('creating offer')

    const offer = await caller.createOffer()
    await caller.setLocalDescription(offer)
    console.log("offer created and set")
    ws.postMessage(JSON.stringify(offer))
    // await callee.setRemoteDescription(new RTCSessionDescription(offerSdp))
}

acceptBtn.onclick = async ()=> {
 
        console.log("offer remote set up and creating answer.......")

        const stream = await navigator.mediaDevices.getUserMedia({audio:true, video:true})
        stream.getTracks().forEach(t => callee.addTrack(t, stream))

        const answer = await callee.createAnswer()
        
        await callee.setLocalDescription(answer)
        ws.postMessage(JSON.stringify(answer))

    

}

async function handleOffer(offer) {
  if(!offer){
    console.warn("offer not found")
    return
  }else{
    await callee.setRemoteDescription(offer)
    console.log("callee offer remote set")
  }
  
}

async function handleAnswer(answer) {
    if(!answer){
        console.warn("answer not found")
        return
    }
    else{
        await caller.setRemoteDescription(answer)
        console.log("Caller remote asnwer set ")
    }
    console.log(callee.connectionState)
    console.log(caller.connectionState)

}