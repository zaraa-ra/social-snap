let shotCount = 1;
let selectedTemplate = '';
let photoList = [];
const video = document.getElementById('video');
const countdownEl = document.getElementById('countdown');
const captureBtn = document.getElementById('capture-btn');
const miniPreviews = document.getElementById('mini-previews');

// --- FUNGSI NAVIGASI BARU ---
function goToTemplates() {
    // Meminta izin AudioContext saat klik pertama (agar suara shutter lancar)
    const dummyCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    document.getElementById('welcome-screen').classList.remove('active');
    document.getElementById('template-selection').classList.add('active');
}

// --- Fungsi Suara Shutter ---
function playShutterSound() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.type = 'white';
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        const bufferSize = audioCtx.sampleRate * 0.1;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) { data[i] = Math.random() * 2 - 1; }
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const noiseFilter = audioCtx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.value = 1000;
        noise.connect(noiseFilter);
        noiseFilter.connect(gainNode);
        gainNode.gain.setValueAtTime(1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        noise.start();
        noise.stop(audioCtx.currentTime + 0.1);
    } catch(e) { console.log("Audio play blocked"); }
}

async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { width: { ideal: 1280 }, height: { ideal: 960 } } 
        });
        video.srcObject = stream;
    } catch (err) { alert("Kamera error!"); }
}

document.querySelectorAll('.template-card').forEach(card => {
    card.addEventListener('click', () => {
        document.querySelectorAll('.template-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedTemplate = card.dataset.template;
        document.getElementById('start-booth-btn').disabled = false;
    });
});

document.getElementById('start-booth-btn').addEventListener('click', () => {
    document.getElementById('template-selection').classList.remove('active');
    document.getElementById('photobooth-camera').classList.add('active');
    startCamera();
});

function setShots(num, btn) {
    shotCount = num;
    document.querySelectorAll('.btn-control').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

function applyFilter() { 
    video.style.filter = document.getElementById('filter-select').value; 
}

// --- LOGIKA CAPTURE (TEKNIK RE-RENDER UNTUK FILTER PERMANEN) ---
captureBtn.addEventListener('click', async () => {
    captureBtn.disabled = true;
    photoList = [];
    miniPreviews.innerHTML = '';

    for (let i = 0; i < shotCount; i++) {
        countdownEl.style.display = 'block';
        for (let c = 3; c > 0; c--) {
            countdownEl.innerText = c;
            await new Promise(r => setTimeout(r, 800));
        }
        countdownEl.style.display = 'none';

        playShutterSound();
        const flash = document.getElementById('flash-effect');
        flash.style.opacity = '1';
        setTimeout(() => flash.style.opacity = '0', 100);
        
        const canvas = document.createElement('canvas');
        canvas.width = 600; 
        canvas.height = 800;
        const ctx = canvas.getContext('2d');

        const vW = video.videoWidth;
        const vH = video.videoHeight;
        const cRatio = canvas.width / canvas.height;
        const vRatio = vW / vH;
        let sx, sy, sw, sh;
        
        if (vRatio > cRatio) {
            sw = vH * cRatio; sh = vH; sx = (vW - sw) / 2; sy = 0;
        } else {
            sw = vW; sh = vW / cRatio; sx = 0; sy = (vH - sh) / 2;
        }

        ctx.save();
        ctx.translate(canvas.width, 0); 
        ctx.scale(-1, 1); 
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        ctx.restore();

        const activeFilter = document.getElementById('filter-select').value;
        if (activeFilter !== 'none') {
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = canvas.width;
            tempCanvas.height = canvas.height;
            const tempCtx = tempCanvas.getContext('2d');
            
            tempCtx.filter = activeFilter;
            tempCtx.drawImage(canvas, 0, 0);
            
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.filter = 'none';
            ctx.drawImage(tempCanvas, 0, 0);
        }
        
        const data = canvas.toDataURL('image/png');
        photoList.push(data);
        
        const img = document.createElement('img');
        img.src = data; 
        img.className = 'mini-photo';
        miniPreviews.appendChild(img);

        await new Promise(r => setTimeout(r, 800));
    }
    generateFinal();
});

async function generateFinal() {
    const canvas = document.getElementById('final-canvas');
    const ctx = canvas.getContext('2d');
    const w = 600, h = 800, p = 45;

    canvas.width = w + (p * 2);
    canvas.height = (h * shotCount) + (p * (shotCount + 1)) + 120;
    ctx.filter = 'none';

    const bgImg = new Image();
    bgImg.src = `${selectedTemplate}.png`;

    const renderPhotos = async () => {
        for (let i = 0; i < photoList.length; i++) {
            const img = new Image();
            img.src = photoList[i];
            await new Promise(r => img.onload = r);
            ctx.fillStyle = "white";
            ctx.fillRect(p-8, p + (i*(h+p)) - 8, w+16, h+16);
            ctx.drawImage(img, p, p + (i*(h+p)), w, h);
        }
        ctx.fillStyle = (selectedTemplate === 'pattern-flower') ? '#2b2d42' : 'white';
        ctx.font = "bold 45px Montserrat";
        ctx.textAlign = "center";
        ctx.fillText("SOCIAL SNAP", canvas.width/2, canvas.height - 50);
        
        document.getElementById('photobooth-camera').classList.remove('active');
        document.getElementById('result-screen').classList.add('active');
        captureBtn.disabled = false;
    };

    bgImg.onload = () => {
        const pattern = ctx.createPattern(bgImg, 'repeat');
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        renderPhotos();
    };
    bgImg.onerror = () => {
        const fallbacks = { 'pattern-love': '#ff4d6d', 'pattern-flower': '#ffb3c1', 'pattern-zoo': '#aacc00', 'pattern-tiger': '#ff9f1c', 'pattern-party': '#2b2d42' };
        ctx.fillStyle = fallbacks[selectedTemplate] || "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        renderPhotos();
    };
}

function downloadPhoto() {
    const link = document.createElement('a');
    link.download = `SocialSnap_${Date.now()}.png`;
    link.href = document.getElementById('final-canvas').toDataURL('image/png');
    link.click();
}

function retakePhoto() {
    document.getElementById('result-screen').classList.remove('active');
    document.getElementById('welcome-screen').classList.add('active'); // Kembali ke Welcome Page
    miniPreviews.innerHTML = '';
}

document.getElementById('back-to-templates').addEventListener('click', () => {
    document.getElementById('photobooth-camera').classList.remove('active');
    document.getElementById('template-selection').classList.add('active');
});