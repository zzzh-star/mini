from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import base64
from PIL import Image, ImageOps
import io
import torch
import torchvision.transforms as transforms
import numpy as np
from model.cnn_model import Net
import os

app = Flask(__name__, template_folder='app/templates', static_folder='app/static')
CORS(app)

# Initialize and load model
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = Net().to(device)

model_path = 'model/mnist_cnn.pth'
if os.path.exists(model_path):
    # Map location ensures it works even if trained on GPU and loaded on CPU
    model.load_state_dict(torch.load(model_path, map_location=device))
    model.eval()
    print("Model loaded successfully.")
else:
    print(f"Warning: Model weights not found at {model_path}. Please run train.py first.")

# Transformation for incoming images
transform = transforms.Compose([
    transforms.Resize((28, 28)),
    transforms.ToTensor(),
    transforms.Normalize((0.1307,), (0.3081,))
])

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    if request.method == 'POST':
        try:
            data = request.get_json()
            if 'image' not in data:
                return jsonify({'error': 'No image provided'}), 400

            image_data = data['image']

            # Remove header if present (e.g., "data:image/png;base64,")
            if ',' in image_data:
                image_data = image_data.split(',')[1]

            # Decode base64 image
            image_bytes = base64.b64decode(image_data)
            image = Image.open(io.BytesIO(image_bytes))

            # Convert to grayscale
            image = image.convert('L')

            # --- Preprocessing for Real-World Images ---
            # 1. Convert to numpy array
            img_np = np.array(image)

            # 2. Thresholding: determine if the background is light or dark.
            # Assuming user writes black/dark on white paper.
            # Use Otsu's thresholding concept or a simple adaptive mean.
            # Since we don't have OpenCV, we'll do a basic global threshold.
            threshold_value = np.mean(img_np) - 20 # slightly below mean to catch dark strokes

            # Create a binary mask where dark pixels (strokes) are 255 (white in MNIST format),
            # and light pixels (paper) are 0 (black in MNIST format).
            binary_mask = np.where(img_np < threshold_value, 255, 0).astype(np.uint8)

            # 3. Find bounding box of the digit
            coords = np.column_stack(np.where(binary_mask > 0))
            if coords.size > 0:
                y_min, x_min = coords.min(axis=0)
                y_max, x_max = coords.max(axis=0)

                # Add proportional padding (e.g., 20% of max dimension)
                box_h = y_max - y_min
                box_w = x_max - x_min
                pad = max(10, int(max(box_h, box_w) * 0.2))

                y_min = max(0, y_min - pad)
                y_max = min(binary_mask.shape[0], y_max + pad)
                x_min = max(0, x_min - pad)
                x_max = min(binary_mask.shape[1], x_max + pad)

                cropped_mask = binary_mask[y_min:y_max, x_min:x_max]

                # 4. Make it square
                h, w = cropped_mask.shape
                size = max(h, w)

                # Center the digit in the square
                y_offset = (size - h) // 2
                x_offset = (size - w) // 2

                square_mask = np.zeros((size, size), dtype=np.uint8)
                square_mask[y_offset:y_offset+h, x_offset:x_offset+w] = cropped_mask

                # Convert back to PIL Image
                processed_image = Image.fromarray(square_mask)
            else:
                # If no digit found (completely blank), just pass a black image
                processed_image = Image.new('L', (28, 28), color=0)

            # --- Apply standard transformations ---
            tensor = transform(processed_image).unsqueeze(0).to(device)

            # Make prediction
            with torch.no_grad():
                output = model(tensor)
                prediction = output.argmax(dim=1, keepdim=True).item()

            return jsonify({'prediction': prediction})

        except Exception as e:
            print(f"Error during prediction: {e}")
            return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
