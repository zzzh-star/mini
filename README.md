# MNIST 手写数字识别 (MNIST Handwritten Digit Recognition)

基于 PyTorch 和 Flask 构建的现代化手写数字识别 Web 应用程序。

## 功能特性
- **手写输入**：提供响应式画板，支持鼠标和触摸屏进行手写输入。
- **图片上传与视频捕捉**：支持上传本地图片或使用摄像头捕捉画面进行识别。
- **模型推理**：基于自定义卷积神经网络（CNN）进行高精度数字识别。
- **现代化 UI**：采用方块化、卡片化的现代设计风格，界面美观易用。
- **易于部署**：提供简单的训练与运行脚本，方便快速上手。

## 环境准备

本项目依赖 Python 环境。请确保已安装 Python 3.8 或更高版本。

1. **克隆仓库**
   ```bash
   git clone <repository_url>
   cd <repository_directory>
   ```

2. **安装依赖**
   建议使用虚拟环境：
   ```bash
   pip install -r requirements.txt
   ```
   依赖项包括：`torch`, `torchvision`, `Flask`, `Pillow`, `numpy`, `Flask-Cors` 等。

## 使用说明

### 1. 训练模型 (可选)
如果您希望自己训练模型或从头开始，可以运行提供的训练脚本。该脚本将自动下载 MNIST 数据集并开始训练，训练完成后会将模型权重保存至 `model/mnist_cnn.pth`。
```bash
python train.py
```

### 2. 启动 Web 服务
运行以下命令启动 Flask 后端服务器：
```bash
python app.py
```
启动成功后，打开浏览器访问：`http://localhost:5000` 或 `http://127.0.0.1:5000`。

## 目录结构
- `app/`: 包含 Flask Web 应用的静态资源与模板。
  - `static/`: 包含样式表 (`style.css`) 和脚本 (`script.js`)。
  - `templates/`: 包含 HTML 页面 (`index.html`)。
- `model/`: 包含模型定义 (`cnn_model.py`) 和训练好的权重文件 (`mnist_cnn.pth`)。
- `app.py`: Flask 主程序，处理路由与模型推理接口。
- `train.py`: 模型训练脚本。
- `requirements.txt`: 项目依赖列表。
