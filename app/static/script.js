document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('paint-canvas');
    const ctx = canvas.getContext('2d');
    const clearBtn = document.getElementById('clear-btn');
    const predictBtn = document.getElementById('predict-btn');
    const resultText = document.getElementById('result-text');
    const statusText = document.getElementById('status-text');

    // New elements for upload and camera
    const uploadBtn = document.getElementById('upload-btn');
    const imageUpload = document.getElementById('image-upload');
    const cameraBtn = document.getElementById('camera-btn');
    const captureBtn = document.getElementById('capture-btn');
    const video = document.getElementById('webcam-video');

    let isDrawing = false;
    let isCameraOpen = false;
    let stream = null;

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

    // --- Image Upload Logic ---
    uploadBtn.addEventListener('click', () => {
        imageUpload.click();
    });

    imageUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                // Clear canvas and draw uploaded image scaled to fit
                initCanvas();
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                // If camera was open, close it
                if (isCameraOpen) {
                    stopCamera();
                }
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);

        // Reset file input value to allow uploading the same file again
        e.target.value = '';
    });

    // --- Camera Logic ---
    async function startCamera() {
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            video.srcObject = stream;
            video.style.display = 'block';
            captureBtn.style.display = 'inline-flex';
            cameraBtn.innerHTML = '<i class="fa-solid fa-camera-rotate"></i> 关闭摄像头';
            isCameraOpen = true;
        } catch (err) {
            console.error("Error accessing camera: ", err);
            alert("无法访问摄像头: " + err.message);
        }
    }

    function stopCamera() {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            video.srcObject = null;
        }
        video.style.display = 'none';
        captureBtn.style.display = 'none';
        cameraBtn.innerHTML = '<i class="fa-solid fa-camera"></i> 开启摄像头';
        isCameraOpen = false;
    }

    cameraBtn.addEventListener('click', () => {
        if (isCameraOpen) {
            stopCamera();
        } else {
            startCamera();
        }
    });

    captureBtn.addEventListener('click', () => {
        if (isCameraOpen) {
            initCanvas();
            // Calculate scale to crop video appropriately to 1:1 ratio if needed, or simply stretch to fit
            // Here we simply draw it to fit the canvas bounds
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            stopCamera();
        }
    });

    // Clear Canvas
    clearBtn.addEventListener('click', () => {
        initCanvas();
        if (isCameraOpen) {
            stopCamera();
        }
        resultText.textContent = '等待输入...';
        resultText.className = 'result-placeholder';
        statusText.innerHTML = '<i class="fa-solid fa-circle-check"></i> 连接就绪';
        statusText.className = 'status-ready';
    });

    // Predict
    predictBtn.addEventListener('click', async () => {
        // Show loading state
        resultText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        resultText.className = 'result-placeholder';
        statusText.innerHTML = '<i class="fa-solid fa-hourglass-half"></i> 正在识别...';
        statusText.className = 'status-loading';

        try {
            const dataURL = canvas.toDataURL('image/png');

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
            statusText.innerHTML = '<i class="fa-solid fa-circle-check"></i> 识别成功';
            statusText.className = 'status-ready';

        } catch (error) {
            console.error('Error during prediction:', error);
            resultText.textContent = '错误';
            resultText.className = 'result-placeholder';
            statusText.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${error.message || '识别失败'}`;
            statusText.className = 'status-error';
        }
    });
});
