from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import base64
from PIL import Image, ImageOps
import io
import torch
import torchvision.transforms as transforms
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

            # The canvas is white-on-black, or black-on-white depending on setup.
            # We assume users draw black on white canvas.
            # Convert to grayscale
            image = image.convert('L')

            # Invert colors: MNIST is white digit on black background
            # If user drew black on white, invert it.
            image = ImageOps.invert(image)

            # Apply transformations
            tensor = transform(image).unsqueeze(0).to(device)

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
