const localVideoStream = document.getElementById("localVideo")
const remoteVideoStream = document.getElementById("remoteVideo")

const joinButton = document.getElementById('join')

let localStream
let pc1
let pc2

const ICE_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" }
    ]
  };
const constraint = {video:true, audio:true}

const offerOptions = {
    offerToReceiveAudio: 1,
    offerToReceiveVideo: 1
  };
  


joinButton.addEventListener('click', async() => {
    
    try{
    const st =  await navigator.mediaDevices.getUserMedia({video: true, audio: true})
      localStream = st
      localVideoStream.srcObject = st
      pc1 = new RTCPeerConnection(ICE_CONFIG)
        pc2= new RTCPeerConnection(ICE_CONFIG)

        pc1.onicecandidate = ({candidate}) => { if (candidate) pc2.addIceCandidate(candidate); };
        pc2.onicecandidate = ({candidate}) => { if (candidate) pc1.addIceCandidate(candidate); };
      
        pc2.ontrack = gotRemoteStream;
        localStream.getTracks().forEach(track => pc1.addTrack(track, localStream));

        console.log('pc1 createOffer start');

        const offer = await pc1.createOffer(offerOptions);
        await onCreateOfferSuccess(offer);
        console.log(
            offer
        )
    

    } catch(e){
        console.log(e)
        onCreateSessionDescriptionError(e);
    }
})



async function onCreateOfferSuccess(offer) {

    try{
        console.log('pc1 setLocalDescription start');
        await pc1.setLocalDescription(offer)
        
        console.log('pc1 setLocalDescription success');
        await pc2.setRemoteDescription(offer)

        const answer =  await pc2.createAnswer();
        console.log('ansssssssswer -------', answer)
        await pc2.setLocalDescription(answer)
        await pc1.setRemoteDescription(answer)
    }catch(e){
        console.error(e)
    }
    
}
  function onSetSessionDescriptionError(error) {
    console.log(`Failed to set session description: ${error.toString()}`);
  }
  
  function gotRemoteStream(e) {
    console.log("🔥 gotRemoteStream called", e);
    if (remoteVideoStream.srcObject !== e.streams[0]) {
      remoteVideoStream.srcObject = e.streams[0];
      console.log("✅ remote stream attached");
    }
  }
  
function onCreateSessionDescriptionError(error) {
    console.log(`Failed to create session description: ${error}`);
  }
