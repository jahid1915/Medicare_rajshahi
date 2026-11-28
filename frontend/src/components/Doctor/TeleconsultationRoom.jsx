import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Video, VideoOff, Mic, MicOff, PhoneOff, MessageSquare,
  FileText, Plus, Trash2, CheckCircle2, ShieldCheck, Send,
  AlertCircle, Loader2, Sparkles, Monitor, Maximize2, RefreshCw,
  Clock, Stethoscope, User, Lock, Download
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n';
import { videoConsultationsAPI, prescriptionsAPI, getSocketBaseUrl } from '../../services/api';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ]
};

export default function TeleconsultationRoom({ consultationId: propId, appointment, onCloseRoom }) {
  const params = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { lang, language, isBangla } = useLanguage();

  const consultationId = propId || params?.consultationId || appointment?.consultationId || appointment?._id;

  // Connection & Room state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [consultation, setConsultation] = useState(null);
  const [roomToken, setRoomToken] = useState('');
  const [connectionStatus, setConnectionStatus] = useState('connecting'); // 'connecting' | 'connected' | 'disconnected'
  const [peerConnected, setPeerConnected] = useState(false);
  const [peerName, setPeerName] = useState('');

  // Media state
  const [isMicOn, setIsMicOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [remoteMicOn, setRemoteMicOn] = useState(true);
  const [remoteVideoOn, setRemoteVideoOn] = useState(true);

  // Active view tab
  const [activeTab, setActiveTab] = useState('call'); // 'call' | 'prescription' | 'chat'

  // Timer state
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // In-call chat
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');

  // Prescription Form State (Attending Physician)
  const isDoctor = ['doctor', 'specialist_doctor'].includes(user?.role);
  const [diagnosis, setDiagnosis] = useState('');
  const [medicines, setMedicines] = useState([
    { name: '', dosage: '1 tablet', frequency: '3 times daily after meals', duration: '5 days' }
  ]);
  const [advice, setAdvice] = useState('Drink plenty of fluids. Rest adequately. Follow up if symptoms persist.');
  const [isSubmittingRx, setIsSubmittingRx] = useState(false);
  const [rxIssued, setRxIssued] = useState(false);
  const [issuedRxData, setIssuedRxData] = useState(null);
  const [rxError, setRxError] = useState('');

  // Refs for WebRTC and Sockets
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const socketRef = useRef(null);
  const chatBottomRef = useRef(null);

  // 1. Fetch Room Token and Consultation Info
  useEffect(() => {
    let active = true;

    async function initializeRoom() {
      if (!consultationId) {
        setError('No consultation ID provided.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');

        // Fetch Room Token (JWT)
        const tokenRes = await videoConsultationsAPI.getRoomToken(consultationId);
        if (!active) return;

        if (tokenRes?.success && tokenRes?.roomToken) {
          setRoomToken(tokenRes.roomToken);
          setConsultation(tokenRes.consultation);

          if (tokenRes.consultation?.chatMessages?.length) {
            setChatMessages(tokenRes.consultation.chatMessages);
          }
          if (tokenRes.consultation?.patientSnapshot?.consultationReason) {
            setDiagnosis(tokenRes.consultation.patientSnapshot.consultationReason);
          }
        } else {
          setError(tokenRes?.message || 'Access denied or consultation has expired.');
        }
      } catch (err) {
        console.error('Error fetching room token:', err);
        if (active) setError(err.message || 'Failed to authenticate video consultation.');
      } finally {
        if (active) setLoading(false);
      }
    }

    initializeRoom();
    return () => { active = false; };
  }, [consultationId]);

  // 2. Call Timer
  useEffect(() => {
    if (connectionStatus !== 'connected') return;
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [connectionStatus]);

  const formatTimer = (totalSec) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // 3. Setup WebRTC PeerConnection and Socket Signaling
  useEffect(() => {
    if (!roomToken || !consultation) return;

    let localStream = null;
    let pc = null;
    let socket = null;

    async function startCall() {
      try {
        // A. Capture Local Media Stream
        try {
          localStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24 } },
            audio: { echoCancellation: true, noiseSuppression: true }
          });
        } catch (mediaErr) {
          console.warn('Camera/Mic not accessible, falling back to simulated stream:', mediaErr);
          const canvas = document.createElement('canvas');
          canvas.width = 640;
          canvas.height = 360;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, 640, 360);
          localStream = canvas.captureStream(10);
        }

        localStreamRef.current = localStream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStream;
        }

        // B. Initialize RTCPeerConnection
        pc = new RTCPeerConnection(RTC_CONFIG);
        peerConnectionRef.current = pc;

        // Add local tracks to peer connection
        localStream.getTracks().forEach(track => {
          pc.addTrack(track, localStream);
        });

        // Remote Track listener
        pc.ontrack = (event) => {
          if (remoteVideoRef.current && event.streams[0]) {
            remoteVideoRef.current.srcObject = event.streams[0];
            setPeerConnected(true);
            setConnectionStatus('connected');
          }
        };

        // ICE Candidate handler
        pc.onicecandidate = (event) => {
          if (event.candidate && socket) {
            socket.emit('ice-candidate', { candidate: event.candidate });
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') {
            setConnectionStatus('connected');
            setPeerConnected(true);
          } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
            setConnectionStatus('disconnected');
          }
        };

        // C. Initialize Socket.io Signaling
        const socketUrl = getSocketBaseUrl();
        socket = io(`${socketUrl}/video-signaling`, {
          path: '/socket.io',
          auth: { token: roomToken },
          transports: ['websocket', 'polling']
        });
        socketRef.current = socket;

        socket.on('connect', () => {
          console.log('[WebRTC Client] Signaling connected to server');
          setConnectionStatus('connected');
        });

        // Other peer joined the room -> Create offer
        socket.on('peer-joined', async (data) => {
          console.log('[WebRTC Client] Peer joined:', data.name, data.role);
          setPeerName(data.name || 'Participant');
          setPeerConnected(true);

          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.emit('offer', { offer });
          } catch (e) {
            console.error('Failed to create offer:', e);
          }
        });

        // Received Offer -> Set remote description & Send Answer
        socket.on('offer', async (data) => {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            socket.emit('answer', { answer });
            setPeerName(data.name || 'Participant');
            setPeerConnected(true);
          } catch (e) {
            console.error('Failed to handle offer:', e);
          }
        });

        // Received Answer -> Set remote description
        socket.on('answer', async (data) => {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
          } catch (e) {
            console.error('Failed to handle answer:', e);
          }
        });

        // Received ICE candidate
        socket.on('ice-candidate', async (data) => {
          try {
            if (data.candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
            }
          } catch (e) {
            console.error('Failed to add ICE candidate:', e);
          }
        });

        // Remote peer media toggle
        socket.on('peer-media-toggle', (data) => {
          if (data.type === 'video') setRemoteVideoOn(data.enabled);
          if (data.type === 'audio') setRemoteMicOn(data.enabled);
        });

        // In-call chat message
        socket.on('chat-message', (msg) => {
          setChatMessages(prev => [...prev, msg]);
          if (chatBottomRef.current) {
            chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
          }
        });

        // Call ended by peer
        socket.on('call-ended', (data) => {
          alert(data?.reason || 'The other participant has ended the consultation.');
          handleExit();
        });

        // Peer left
        socket.on('peer-left', () => {
          setPeerConnected(false);
        });

      } catch (err) {
        console.error('WebRTC initialization error:', err);
        setError('Could not establish WebRTC video stream.');
      }
    }

    startCall();

    return () => {
      if (localStream) {
        localStream.getTracks().forEach(t => t.stop());
      }
      if (pc) {
        pc.close();
      }
      if (socket) {
        socket.disconnect();
      }
    };
  }, [roomToken, consultation]);

  // 4. Media Controls
  const toggleMic = () => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      if (audioTracks.length > 0) {
        const nextState = !audioTracks[0].enabled;
        audioTracks[0].enabled = nextState;
        setIsMicOn(nextState);
        socketRef.current?.emit('media-toggle', { type: 'audio', enabled: nextState });
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      if (videoTracks.length > 0) {
        const nextState = !videoTracks[0].enabled;
        videoTracks[0].enabled = nextState;
        setIsVideoOn(nextState);
        socketRef.current?.emit('media-toggle', { type: 'video', enabled: nextState });
      }
    }
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];

        if (peerConnectionRef.current) {
          const sender = peerConnectionRef.current.getSenders().find(s => s.track && s.track.kind === 'video');
          if (sender) sender.replaceTrack(screenTrack);
        }

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = screenStream;
        }

        screenTrack.onended = () => {
          stopScreenShare();
        };

        setIsScreenSharing(true);
      } catch (e) {
        console.warn('Screen share cancelled:', e);
      }
    } else {
      stopScreenShare();
    }
  };

  const stopScreenShare = () => {
    if (localStreamRef.current) {
      const originalVideoTrack = localStreamRef.current.getVideoTracks()[0];
      if (peerConnectionRef.current) {
        const sender = peerConnectionRef.current.getSenders().find(s => s.track && s.track.kind === 'video');
        if (sender && originalVideoTrack) sender.replaceTrack(originalVideoTrack);
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
    }
    setIsScreenSharing(false);
  };

  // 5. In-call Chat
  const handleSendChat = () => {
    if (!chatInput.trim()) return;

    const msg = {
      senderRole: isDoctor ? 'doctor' : 'patient',
      senderName: user?.name || (isDoctor ? 'Doctor' : 'Patient'),
      text: chatInput.trim(),
      timestamp: new Date()
    };

    setChatMessages(prev => [...prev, msg]);
    socketRef.current?.emit('chat-message', { text: msg.text });
    setChatInput('');

    setTimeout(() => {
      if (chatBottomRef.current) chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  // 6. Doctor Prescription Pad & Complete Consultation
  const handleAddMedicine = () => {
    setMedicines(prev => [...prev, { name: '', dosage: '1 tablet', frequency: '3 times daily after meals', duration: '5 days' }]);
  };

  const handleRemoveMedicine = (idx) => {
    setMedicines(prev => prev.filter((_, i) => i !== idx));
  };

  const handleIssuePrescription = async () => {
    try {
      setIsSubmittingRx(true);
      setRxError('');

      const validMeds = medicines
        .filter(m => m.name.trim())
        .map(m => ({
          medicine_name: m.name.trim(),
          dosage: m.dosage.trim() || '1 tablet',
          duration: m.duration.trim() || '5 days',
          timing: 'After meal',
          instructions: m.frequency.trim() || 'As directed'
        }));

      if (validMeds.length === 0) {
        setRxError('Please specify at least one medication name.');
        setIsSubmittingRx(false);
        return;
      }

      const patientId = consultation?.patientId?._id || consultation?.patientId;
      const docName = consultation?.doctorId?.name || user?.name || 'Attending Physician';
      const docSpecialty = consultation?.doctorId?.specialty || 'General Medicine';

      const payload = {
        patient_id: patientId,
        appointment_id: consultation?.appointmentId?._id || consultation?.appointmentId,
        diagnosis: diagnosis.trim() || 'Clinical Teleconsultation',
        medicines: validMeds,
        advice: advice.trim(),
        source_type: 'teleconsultation',
        doctor_name: docName,
        doctor_specialization: docSpecialty
      };

      const res = await prescriptionsAPI.create(payload);
      if (res?.success || res?.status === 201 || res?.data) {
        const createdRx = res?.data?.data || res?.data || res;
        setIssuedRxData(createdRx);
        setRxIssued(true);

        // Mark consultation complete in DB
        await videoConsultationsAPI.complete(consultationId, {
          prescriptionId: createdRx._id,
          doctorNotes: `Prescription #${createdRx.prescription_number || 'ISSUED'} issued. Diagnosis: ${diagnosis}`
        });

        // Inform other peer via chat
        socketRef.current?.emit('chat-message', {
          text: `📋 Digital Prescription #${createdRx.prescription_number || 'ISSUED'} has been issued.`
        });
      } else {
        setRxError(res?.message || 'Failed to issue prescription.');
      }
    } catch (err) {
      console.error('Prescription issuance failed:', err);
      setRxError(err.message || 'Error communicating with healthcare server.');
    } finally {
      setIsSubmittingRx(false);
    }
  };

  // 7. End Call and Exit
  const handleExit = async () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
    }
    if (socketRef.current) {
      socketRef.current.emit('end-call', { reason: 'User completed consultation' });
      socketRef.current.disconnect();
    }

    if (isDoctor && consultationId) {
      try {
        await videoConsultationsAPI.complete(consultationId, {
          doctorNotes: 'Consultation concluded by doctor.'
        });
      } catch (_) {}
    }

    if (onCloseRoom) {
      onCloseRoom();
    } else {
      if (isDoctor) {
        navigate('/doctor-portal/consultations');
      } else {
        navigate('/dashboard/telemedicine');
      }
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-slate-950 z-[9999] flex flex-col items-center justify-center text-slate-100 font-sans">
        <Loader2 className="w-12 h-12 text-teal-400 animate-spin mb-4" />
        <h3 className="text-lg font-bold text-slate-200">Connecting to Niramoy Secure Video Room...</h3>
        <p className="text-xs text-slate-400 mt-2">Authenticating WebRTC HD encrypted channel</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-slate-950 z-[9999] flex flex-col items-center justify-center text-slate-100 font-sans p-6">
        <div className="w-16 h-16 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-slate-100 mb-2">Consultation Room Unavailable</h3>
        <p className="text-sm text-slate-400 max-w-md text-center mb-6">{error}</p>
        <button
          onClick={() => navigate(isDoctor ? '/doctor-portal' : '/dashboard')}
          className="btn btn-primary text-sm py-2 px-6 rounded-xl"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const otherPersonName = isDoctor
    ? (consultation?.patientSnapshot?.name || consultation?.patientId?.name || peerName || 'Patient')
    : (consultation?.doctorId?.name || peerName || 'Dr. Specialist');

  const otherPersonSub = isDoctor
    ? (isBangla ? 'রোগী • নিরাময় টেলিমেডিসিন' : 'Registered Patient • Telemedicine')
    : (consultation?.doctorId?.specialty || (isBangla ? 'বিশেষজ্ঞ চিকিৎসক' : 'Specialist Physician'));

  return (
    <div className="fixed inset-0 bg-slate-950 z-[9999] flex flex-col font-sans text-slate-100 select-none">
      {/* ── TOP HEADER BAR ── */}
      <div className="px-6 py-3 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full text-emerald-400 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>HD WebRTC Live</span>
          </div>

          <div>
            <h3 className="font-extrabold text-sm text-slate-100 flex items-center gap-2">
              <span>{otherPersonName}</span>
              <span className="text-xs font-normal text-slate-400">• {otherPersonSub}</span>
            </h3>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1 font-mono text-teal-400">
                <Clock className="w-3.5 h-3.5 text-teal-400" />
                {formatTimer(elapsedSeconds)}
              </span>
              <span>• Room: {consultation?.roomId || consultationId}</span>
              {consultation?.isFreeConsultation && (
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                  1st Free Consultation
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-xl border border-slate-700/60">
          <button
            onClick={() => setActiveTab('call')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'call' ? 'bg-teal-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>Video Call</span>
          </button>

          {isDoctor && (
            <button
              onClick={() => setActiveTab('prescription')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'prescription' ? 'bg-teal-600 text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Prescription Pad</span>
              {rxIssued && <span className="w-2 h-2 rounded-full bg-emerald-400"></span>}
            </button>
          )}

          <button
            onClick={() => setActiveTab('chat')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'chat' ? 'bg-teal-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat</span>
            {chatMessages.length > 0 && (
              <span className="bg-slate-700 text-teal-300 text-[10px] px-1.5 py-0.2 rounded-full">
                {chatMessages.length}
              </span>
            )}
          </button>
        </div>

        {/* End Call Button */}
        <button
          onClick={handleExit}
          className="bg-red-600/90 hover:bg-red-600 text-white text-xs font-bold py-1.5 px-4 rounded-xl flex items-center gap-1.5 shadow-lg transition-all"
        >
          <PhoneOff className="w-3.5 h-3.5" />
          <span>{isBangla ? 'কল সমাপ্ত করুন' : 'End Call'}</span>
        </button>
      </div>

      {/* ── MAIN CONTENT VIEW ── */}
      <div className="flex-1 overflow-hidden relative flex">

        {/* 1. VIDEO CALL STREAM VIEW */}
        {activeTab === 'call' && (
          <div className="flex-1 relative bg-slate-950 flex items-center justify-center p-4">
            {/* Remote Video (Primary Stage) */}
            <div className="w-full max-w-5xl aspect-video rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden relative shadow-2xl flex items-center justify-center">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className={`w-full h-full object-cover ${(!remoteVideoOn || !peerConnected) ? 'hidden' : 'block'}`}
              />

              {(!remoteVideoOn || !peerConnected) && (
                <div className="text-center p-6 space-y-3">
                  <div className="w-24 h-24 rounded-full bg-slate-800 border-2 border-slate-700 flex items-center justify-center mx-auto text-teal-400 text-3xl font-extrabold shadow-inner">
                    {otherPersonName.charAt(0) || 'U'}
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-slate-200">{otherPersonName}</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      {peerConnected ? 'Camera is currently muted' : 'Waiting for participant to connect...'}
                    </p>
                  </div>
                </div>
              )}

              {/* Status Pill on Stage */}
              <div className="absolute top-4 left-4 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800 text-xs font-bold flex items-center gap-2 text-slate-200">
                <span className={`w-2 h-2 rounded-full ${peerConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`}></span>
                <span>{peerConnected ? `${otherPersonName} (HD)` : 'Waiting for connection...'}</span>
              </div>

              {/* Local Participant PIP */}
              <div className="absolute bottom-4 right-4 w-48 aspect-video rounded-xl bg-slate-950 border-2 border-teal-500/80 overflow-hidden shadow-2xl">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${!isVideoOn ? 'hidden' : 'block'}`}
                />
                {!isVideoOn && (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-slate-400 text-xs">
                    <VideoOff className="w-5 h-5 mb-1" />
                    <span>Camera off</span>
                  </div>
                )}
                <span className="absolute bottom-1 left-2 text-[10px] bg-slate-900/80 px-1.5 py-0.5 rounded text-slate-300 font-bold">
                  You {!isMicOn && '(Muted)'}
                </span>
              </div>
            </div>

            {/* Bottom Floating Control Bar */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/90 backdrop-blur-md px-6 py-3 rounded-full border border-slate-700/80 flex items-center gap-4 shadow-2xl">
              {/* Mic Toggle */}
              <button
                onClick={toggleMic}
                title={isMicOn ? 'Mute Microphone' : 'Unmute Microphone'}
                className={`p-3 rounded-full transition-all ${isMicOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-red-600 text-white'}`}
              >
                {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </button>

              {/* Video Toggle */}
              <button
                onClick={toggleVideo}
                title={isVideoOn ? 'Stop Camera' : 'Start Camera'}
                className={`p-3 rounded-full transition-all ${isVideoOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-red-600 text-white'}`}
              >
                {isVideoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>

              {/* Screen Share Toggle */}
              <button
                onClick={toggleScreenShare}
                title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
                className={`p-3 rounded-full transition-all ${isScreenSharing ? 'bg-teal-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-white'}`}
              >
                <Monitor className="w-5 h-5" />
              </button>

              {/* Doctor Prescription Pad Shortcut */}
              {isDoctor && (
                <button
                  onClick={() => setActiveTab('prescription')}
                  className="bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold py-2.5 px-4 rounded-full flex items-center gap-1.5 shadow"
                >
                  <FileText className="w-4 h-4" />
                  <span>Prescription Pad</span>
                </button>
              )}

              {/* End Call */}
              <button
                onClick={handleExit}
                title="End Consultation"
                className="p-3 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-lg transition-all"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* 2. DOCTOR PRESCRIPTION PAD */}
        {activeTab === 'prescription' && (
          <div className="flex-1 bg-slate-900 overflow-y-auto p-6 flex justify-center">
            <div className="w-full max-w-3xl bg-slate-950 border border-slate-800 rounded-2xl p-6 space-y-6 shadow-2xl text-xs">
              <div className="flex justify-between items-start border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg font-extrabold text-teal-400 uppercase tracking-wide flex items-center gap-2">
                    <Stethoscope className="w-5 h-5 text-teal-400" />
                    Niramoy Digital Prescription Pad
                  </h3>
                  <p className="text-slate-400 text-xs mt-1">
                    Live Teleconsultation • ID: {consultation?.consultationId || consultationId}
                  </p>
                </div>
                <div className="text-right text-slate-400">
                  <div><strong>Physician:</strong> {consultation?.doctorId?.name || user?.name}</div>
                  <div><strong>Patient:</strong> {otherPersonName}</div>
                  <div><strong>Date:</strong> {new Date().toLocaleDateString()}</div>
                </div>
              </div>

              {rxError && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{rxError}</span>
                </div>
              )}

              {rxIssued ? (
                <div className="p-8 text-center space-y-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl">
                  <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto" />
                  <h4 className="text-lg font-bold text-slate-100">Prescription Successfully Issued!</h4>
                  <div className="inline-block bg-slate-900 border border-slate-800 rounded-lg px-4 py-2 font-mono text-sm text-teal-400 font-bold">
                    {issuedRxData?.prescription_number || 'RX-GENERATED'}
                  </div>
                  <p className="text-xs text-slate-300 max-w-md mx-auto">
                    Prescription is recorded in MongoDB and instantly dispatched to the patient portal and pharmacy network.
                  </p>
                  <div className="flex justify-center gap-3 pt-2">
                    <button
                      onClick={() => setActiveTab('call')}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs py-2 px-5 rounded-xl font-bold"
                    >
                      Return to Call
                    </button>
                    <button
                      onClick={handleExit}
                      className="bg-teal-600 hover:bg-teal-500 text-white text-xs py-2 px-6 rounded-xl font-bold"
                    >
                      Complete & Conclude Session
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Diagnosis */}
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Clinical Diagnosis / Symptoms:</label>
                    <input
                      type="text"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 focus:border-teal-500 outline-none text-xs"
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      placeholder="e.g. Acute Upper Respiratory Infection, Mild Hypertension"
                    />
                  </div>

                  {/* Medicines */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="font-bold text-slate-300">Prescribed Medications (Rx):</label>
                      <button
                        type="button"
                        onClick={handleAddMedicine}
                        className="text-teal-400 hover:text-teal-300 font-bold text-xs flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Drug
                      </button>
                    </div>

                    <div className="space-y-2">
                      {medicines.map((m, idx) => (
                        <div key={idx} className="flex gap-2 items-center bg-slate-900/60 p-2 rounded-xl border border-slate-800">
                          <input
                            type="text"
                            placeholder="Medicine Name (e.g. Tab. Paracetamol 500mg)"
                            value={m.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMedicines(prev => prev.map((item, i) => i === idx ? { ...item, name: val } : item));
                            }}
                            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-100 outline-none"
                          />
                          <input
                            type="text"
                            placeholder="Dosage (1 tab)"
                            value={m.dosage}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMedicines(prev => prev.map((item, i) => i === idx ? { ...item, dosage: val } : item));
                            }}
                            className="w-24 bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-100 outline-none"
                          />
                          <input
                            type="text"
                            placeholder="Frequency (1+0+1)"
                            value={m.frequency}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMedicines(prev => prev.map((item, i) => i === idx ? { ...item, frequency: val } : item));
                            }}
                            className="w-32 bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-100 outline-none"
                          />
                          <input
                            type="text"
                            placeholder="Duration (5 days)"
                            value={m.duration}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMedicines(prev => prev.map((item, i) => i === idx ? { ...item, duration: val } : item));
                            }}
                            className="w-24 bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-100 outline-none"
                          />
                          {medicines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMedicine(idx)}
                              className="text-red-400 hover:text-red-300 p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Dietary Advice */}
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Physician Advice & Lifestyle:</label>
                    <textarea
                      rows={2}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 focus:border-teal-500 outline-none text-xs"
                      value={advice}
                      onChange={(e) => setAdvice(e.target.value)}
                    />
                  </div>

                  {/* Action buttons */}
                  <div className="pt-2 flex justify-end gap-3">
                    <button
                      type="button"
                      disabled={isSubmittingRx}
                      onClick={handleIssuePrescription}
                      className="bg-teal-600 hover:bg-teal-500 text-white font-bold py-2.5 px-6 rounded-xl flex items-center gap-2 shadow"
                    >
                      {isSubmittingRx ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Generating Prescription...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Issue Official Prescription & Complete</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. IN-CALL REAL-TIME CHAT */}
        {activeTab === 'chat' && (
          <div className="flex-1 bg-slate-900 flex flex-col justify-between max-w-2xl mx-auto my-4 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            {/* Chat Messages */}
            <div className="flex-1 p-4 overflow-y-auto space-y-3">
              {chatMessages.length === 0 ? (
                <div className="text-center text-slate-500 py-12 text-xs">
                  No messages yet. Send a note to the participant.
                </div>
              ) : (
                chatMessages.map((msg, i) => {
                  const isMine = (msg.senderRole === 'doctor' && isDoctor) || (msg.senderRole === 'patient' && !isDoctor);
                  return (
                    <div key={i} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                      <div className="text-[10px] text-slate-400 mb-0.5">
                        {msg.senderName || msg.senderRole}
                      </div>
                      <div
                        className={`max-w-xs px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
                          isMine
                            ? 'bg-teal-600 text-white rounded-br-none'
                            : 'bg-slate-800 text-slate-100 rounded-bl-none border border-slate-700'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Chat Input Bar */}
            <div className="p-3 bg-slate-950 border-t border-slate-800 flex items-center gap-2">
              <input
                type="text"
                placeholder="Type a clinical note or message..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 outline-none focus:border-teal-500"
              />
              <button
                onClick={handleSendChat}
                className="bg-teal-600 hover:bg-teal-500 text-white p-2 rounded-xl"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
