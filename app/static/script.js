document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('paint-canvas');
    const ctx = canvas.getContext('2d');
    const clearBtn = document.getElementById('clear-btn');
    const predictBtn = document.getElementById('predict-btn');
    const resultText = document.getElementById('result-text');
    const statusText = document.getElementById('status-text');

    // Tab Elements
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    // Upload Elements
    const fileInput = document.getElementById('file-input');
    const uploadPreview = document.getElementById('upload-preview');
    const uploadLabelArea = document.getElementById('upload-label-area');
    const uploadPredictBtn = document.getElementById('upload-predict-btn');
    let uploadedImageBase64 = null;

    // Camera Elements
    const video = document.getElementById('camera-video');
    const cameraCanvas = document.getElementById('camera-canvas');
    const toggleCameraBtn = document.getElementById('toggle-camera-btn');
    const cameraPredictBtn = document.getElementById('camera-predict-btn');
    let cameraStream = null;
    let cameraInterval = null;
    let isCameraActive = false;

    // --- Tab Logic ---
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class from all
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));

            // Add active class to clicked tab
            btn.classList.add('active');
            const tabId = btn.getAttribute('data-tab');
            document.getElementById(`tab-${tabId}`).classList.add('active');

            // Reset state when switching tabs
            resetResult();

            // Stop camera if switching away from camera tab
            if (tabId !== 'camera' && isCameraActive) {
                stopCamera();
            }
        });
    });

    function resetResult() {
        resultText.textContent = '等待输入...';
        resultText.className = 'result-placeholder';
        statusText.innerHTML = '<i class="fa-solid fa-circle-check"></i> 连接就绪';
        statusText.className = 'status-ready';
    }

    // --- Draw Logic ---
    let isDrawing = false;

    // Initialize canvas with white background
    function initCanvas() {
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // Setup drawing style
        ctx.lineWidth = 15;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'black';
    }

    initCanvas();

    // Event Listeners for drawing
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseout', stopDrawing);

    // Touch support for mobile devices
    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', stopDrawing);

    function getMousePos(e) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    function getTouchPos(e) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: e.touches[0].clientX - rect.left,
            y: e.touches[0].clientY - rect.top
        };
    }

    function startDrawing(e) {
        isDrawing = true;
        const pos = getMousePos(e);
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
    }

    function handleTouchStart(e) {
        e.preventDefault();
        isDrawing = true;
        const pos = getTouchPos(e);
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
    }

    function draw(e) {
        if (!isDrawing) return;
        const pos = getMousePos(e);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
    }

    function handleTouchMove(e) {
        e.preventDefault();
        if (!isDrawing) return;
        const pos = getTouchPos(e);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
    }

    function stopDrawing() {
        isDrawing = false;
    }

    // Clear Canvas
    clearBtn.addEventListener('click', () => {
        initCanvas();
        resetResult();
    });

    // --- Upload Logic ---
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                uploadPreview.src = e.target.result;
                uploadPreview.style.display = 'block';
                uploadLabelArea.style.display = 'none';
                uploadedImageBase64 = e.target.result;
                uploadPredictBtn.disabled = false;
                resetResult();
            };
            reader.readAsDataURL(file);
        }
    });

    // Allow clicking on the label area to trigger file input
    uploadLabelArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadLabelArea.style.backgroundColor = '#f1f3f5';
    });

    uploadLabelArea.addEventListener('dragleave', (e) => {
        e.preventDefault();
        uploadLabelArea.style.backgroundColor = 'transparent';
    });

    uploadLabelArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadLabelArea.style.backgroundColor = 'transparent';
        if (e.dataTransfer.files.length) {
            fileInput.files = e.dataTransfer.files;
            fileInput.dispatchEvent(new Event('change'));
        }
    });

    // --- Camera Logic ---
    async function startCamera() {
        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: 280, height: 280 } });
            video.srcObject = cameraStream;
            isCameraActive = true;
            toggleCameraBtn.innerHTML = '<i class="fa-solid fa-video-slash"></i> 关闭摄像头';
            toggleCameraBtn.classList.remove('btn-secondary');
            toggleCameraBtn.classList.add('btn-primary'); // Highlight that it's on
            cameraPredictBtn.disabled = false;
            resetResult();
        } catch (err) {
            console.error("Error accessing camera:", err);
            statusText.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> 无法访问摄像头: ${err.message}`;
            statusText.className = 'status-error';
        }
    }

    function stopCamera() {
        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            video.srcObject = null;
        }
        isCameraActive = false;
        toggleCameraBtn.innerHTML = '<i class="fa-solid fa-video"></i> 开启摄像头';
        toggleCameraBtn.classList.add('btn-secondary');
        toggleCameraBtn.classList.remove('btn-primary');
        cameraPredictBtn.disabled = true;
        stopRealTimePrediction();
    }

    toggleCameraBtn.addEventListener('click', () => {
        if (isCameraActive) {
            stopCamera();
        } else {
            startCamera();
        }
    });

    function captureFrame() {
        if (!isCameraActive) return null;
        const ctx = cameraCanvas.getContext('2d');
        // Draw the video frame to the canvas. Need to flip it horizontally if the video is flipped via CSS
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(video, -cameraCanvas.width, 0, cameraCanvas.width, cameraCanvas.height);
        ctx.restore();
        return cameraCanvas.toDataURL('image/png');
    }

    let isPredicting = false;

    function startRealTimePrediction() {
        cameraPredictBtn.innerHTML = '<i class="fa-solid fa-stop"></i> 停止识别';
        cameraPredictBtn.classList.remove('btn-primary');
        cameraPredictBtn.classList.add('btn-secondary');

        // Initial call
        doPrediction(captureFrame(), true);

        // Interval call
        cameraInterval = setInterval(async () => {
            if (isPredicting) return; // Wait for previous prediction to finish
            const frame = captureFrame();
            if (frame) {
               isPredicting = true;
               await doPrediction(frame, true);
               isPredicting = false;
            }
        }, 500); // 500ms interval
    }

    function stopRealTimePrediction() {
        if (cameraInterval) {
            clearInterval(cameraInterval);
            cameraInterval = null;
        }
        cameraPredictBtn.innerHTML = '<i class="fa-solid fa-bolt"></i> 实时识别';
        cameraPredictBtn.classList.add('btn-primary');
        cameraPredictBtn.classList.remove('btn-secondary');
    }

    cameraPredictBtn.addEventListener('click', () => {
        if (cameraInterval) {
            stopRealTimePrediction();
        } else {
            startRealTimePrediction();
        }
    });


    // --- Generic Predict Function ---
    async function doPrediction(dataURL, isRealTime = false) {
        if (!dataURL) return;

        if (!isRealTime) {
            // Show loading state for manual triggers
            resultText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
            resultText.className = 'result-placeholder';
            statusText.innerHTML = '<i class="fa-solid fa-hourglass-half"></i> 正在识别...';
            statusText.className = 'status-loading';
        } else {
            statusText.innerHTML = '<i class="fa-solid fa-bolt"></i> 实时检测中...';
            statusText.className = 'status-ready';
        }

        try {
            const response = await fetch('/predict', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ image: dataURL })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();

            if (data.error) {
                throw new Error(data.error);
            }

            // Display result
            resultText.textContent = data.prediction;
            resultText.className = ''; // Remove placeholder class

            if (!isRealTime) {
                statusText.innerHTML = '<i class="fa-solid fa-circle-check"></i> 识别成功';
                statusText.className = 'status-ready';
            }

        } catch (error) {
            console.error('Error during prediction:', error);
            if (!isRealTime) {
                resultText.textContent = '错误';
                resultText.className = 'result-placeholder';
            }
            statusText.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${error.message || '识别失败'}`;
            statusText.className = 'status-error';
        }
    }

    // Predict Event Listeners
    predictBtn.addEventListener('click', () => {
        const dataURL = canvas.toDataURL('image/png');
        doPrediction(dataURL);
    });

    uploadPredictBtn.addEventListener('click', () => {
        if (uploadedImageBase64) {
            doPrediction(uploadedImageBase64);
        }
    });
});
