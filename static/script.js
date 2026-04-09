document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('draw-canvas');
    const ctx = canvas.getContext('2d');
    const clearBtn = document.getElementById('clear-btn');
    const predictBtn = document.getElementById('predict-btn');
    const predictionResult = document.getElementById('prediction-result');
    const confidenceScore = document.getElementById('confidence-score');

    let isDrawing = false;

    // Initialize canvas background to white
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Set drawing style to black to simulate MNIST (which we will invert on backend)
    ctx.strokeStyle = "black";
    ctx.lineWidth = 15;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Mouse events
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseout', stopDrawing);

    // Touch events for mobile
    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', stopDrawing);

    function startDrawing(e) {
        isDrawing = true;
        draw(e);
    }

    function draw(e) {
        if (!isDrawing) return;
        e.preventDefault();

        const rect = canvas.getBoundingClientRect();
        let x, y;

        if (e.type.includes('touch')) {
            x = e.touches[0].clientX - rect.left;
            y = e.touches[0].clientY - rect.top;
        } else {
            x = e.clientX - rect.left;
            y = e.clientY - rect.top;
        }

        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
    }

    function stopDrawing() {
        isDrawing = false;
        ctx.beginPath();
    }

    function handleTouchStart(e) {
        e.preventDefault();
        startDrawing(e);
    }

    function handleTouchMove(e) {
        e.preventDefault();
        draw(e);
    }

    // Clear canvas
    clearBtn.addEventListener('click', () => {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        predictionResult.innerText = "-";
        confidenceScore.innerText = "0%";
    });

    // Predict
    predictBtn.addEventListener('click', async () => {
        // Get image data URL from canvas
        const dataURL = canvas.toDataURL('image/png');

        predictBtn.disabled = true;
        predictBtn.innerText = "识别中...";

        try {
            const response = await fetch('/predict', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ image: dataURL })
            });

            if (!response.ok) {
                throw new Error('网络请求失败');
            }

            const data = await response.json();

            if (data.error) {
                alert("识别失败: " + data.error);
            } else {
                predictionResult.innerText = data.prediction;
                confidenceScore.innerText = data.confidence;
            }

        } catch (error) {
            console.error('Error:', error);
            alert('发生错误，请查看控制台');
        } finally {
            predictBtn.disabled = false;
            predictBtn.innerText = "识别数字";
        }
    });
});
