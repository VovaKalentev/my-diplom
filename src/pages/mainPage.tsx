import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import * as tf from '@tensorflow/tfjs';
import * as bodyPix from '@tensorflow-models/body-pix';

// Простые OrbitControls
class SimpleOrbitControls {
  constructor(camera: THREE.Camera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.isMouseDown = false;
    this.previousMousePosition = { x: 0, y: 0 };
    this.init();
  }

  private camera: THREE.Camera;
  private domElement: HTMLElement;
  private isMouseDown: boolean;
  private previousMousePosition: { x: number; y: number };

  private init() {
    this.domElement.addEventListener('mousedown', this.onMouseDown.bind(this));
    this.domElement.addEventListener('mousemove', this.onMouseMove.bind(this));
    this.domElement.addEventListener('mouseup', this.onMouseUp.bind(this));
    this.domElement.addEventListener('wheel', this.onWheel.bind(this));
  }

  private onMouseDown(event: MouseEvent) {
    this.isMouseDown = true;
    this.previousMousePosition = { x: event.clientX, y: event.clientY };
  }

  private onMouseMove(event: MouseEvent) {
    if (!this.isMouseDown) return;

    const deltaX = event.clientX - this.previousMousePosition.x;
    const deltaY = event.clientY - this.previousMousePosition.y;

    if (this.camera instanceof THREE.PerspectiveCamera) {
      this.camera.position.x -= deltaX * 0.01;
      this.camera.position.y += deltaY * 0.01;
      this.camera.lookAt(0, 0, 0);
    }

    this.previousMousePosition = { x: event.clientX, y: event.clientY };
  }

  private onMouseUp() {
    this.isMouseDown = false;
  }

  private onWheel(event: WheelEvent) {
    if (this.camera instanceof THREE.PerspectiveCamera) {
      if (event.deltaY < 0) {
        this.camera.position.z -= 0.5;
      } else {
        this.camera.position.z += 0.5;
      }
    }
  }

  public dispose() {
    this.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.domElement.removeEventListener('mousemove', this.onMouseMove);
    this.domElement.removeEventListener('mouseup', this.onMouseUp);
    this.domElement.removeEventListener('wheel', this.onWheel);
  }
}

interface Point {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
}

const Scanner3D: React.FC = () => {
  const [isScanning, setIsScanning] = useState(false);
  const [points, setPoints] = useState<Point[]>([]);
  const [status, setStatus] = useState('Загрузка...');
  const [isModelLoaded, setIsModelLoaded] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<SimpleOrbitControls | null>(null);
  const pointsRef = useRef<THREE.Points | null>(null);

  const modelRef = useRef<bodyPix.BodyPix | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationIdRef = useRef<number>(0);

  // Инициализация TensorFlow и модели
  useEffect(() => {
    const init = async () => {
      try {
        setStatus('Инициализация TensorFlow...');
        await tf.setBackend('webgl');
        await tf.ready();

        setStatus('Загрузка нейросети...');
        const model = await bodyPix.load({
          architecture: 'MobileNetV1',
          outputStride: 16,
          multiplier: 0.75,
          quantBytes: 2
        });

        modelRef.current = model;
        setIsModelLoaded(true);
        setStatus('Готов к сканированию!');
      } catch (error) {
        console.error('Ошибка инициализации:', error);
        setStatus('Ошибка загрузки');
      }
    };

    init();
  }, []);

  // Инициализация 3D сцены
  useEffect(() => {
    if (!containerRef.current) return;

    // Сцена
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a1a);
    sceneRef.current = scene;

    // Камера
    const camera = new THREE.PerspectiveCamera(
      75,
      containerRef.current.clientWidth / containerRef.current.clientHeight,
      0.1,
      1000
    );
    camera.position.set(0, 2, 8);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Рендерер
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Контролы
    const controls = new SimpleOrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;

    // Освещение
    const ambientLight = new THREE.AmbientLight(0x404040, 1.5);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(5, 10, 7);
    scene.add(directionalLight);

    // Сетка для ориентира
    const gridHelper = new THREE.GridHelper(10, 10, 0x444444, 0x222222);
    scene.add(gridHelper);

    // Анимация
    const animate = () => {
      animationIdRef.current = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    // Обработчик изменения размера
    const handleResize = () => {
      if (!containerRef.current || !camera || !renderer) return;
      camera.aspect = containerRef.current.clientWidth / containerRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationIdRef.current);
      controls.dispose();
      window.removeEventListener('resize', handleResize);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Обновление точек в сцене
  useEffect(() => {
    if (!sceneRef.current || points.length === 0) return;

    // Удаляем старые точки
    if (pointsRef.current) {
      sceneRef.current.remove(pointsRef.current);
    }

    // Создаем новые точки
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(points.length * 3);
    const colors = new Float32Array(points.length * 3);

    for (let i = 0; i < points.length; i++) {
      positions[i * 3] = points[i].x;
      positions[i * 3 + 1] = points[i].y;
      positions[i * 3 + 2] = points[i].z;

      colors[i * 3] = points[i].r;
      colors[i * 3 + 1] = points[i].g;
      colors[i * 3 + 2] = points[i].b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.1,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.9
    });

    pointsRef.current = new THREE.Points(geometry, material);
    sceneRef.current.add(pointsRef.current);
  }, [points]);

  // Функция сканирования кадра
  const scanFrame = async (): Promise<Point[]> => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const model = modelRef.current;

    if (!video || !canvas || !model) return [];

    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    // Устанавливаем размеры canvas
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Рисуем текущий кадр
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const newPoints: Point[] = [];

    // Сканируем каждый 8-й пиксель для производительности
    const step = 8;

    for (let y = 0; y < canvas.height; y += step) {
      for (let x = 0; x < canvas.width; x += step) {
        const index = (y * canvas.width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];

        // Пропускаем слишком темные/светлые пиксели
        if (r + g + b < 50 || r + g + b > 700) continue;

        // Простая логика глубины на основе положения пикселя
        const normalizedX = (x / canvas.width) * 2 - 1;
        const normalizedY = (y / canvas.height) * 2 - 1;

        const distanceFromCenter = Math.sqrt(normalizedX * normalizedX + normalizedY * normalizedY);
        let depth = 0.3 + distanceFromCenter * 0.7;

        // Добавляем вариативность
        depth += (Math.random() - 0.5) * 0.2;
        depth = Math.max(0.1, Math.min(1.5, depth));

        // Преобразуем в 3D координаты
        const scale = 6;
        const point3D = {
          x: normalizedX * scale * depth,
          y: -normalizedY * scale * depth * 0.5,
          z: -scale * (1 - depth)
        };

        newPoints.push({
          ...point3D,
          r: r / 255,
          g: g / 255,
          b: b / 255
        });
      }
    }

    return newPoints;
  };

  // Запуск сканирования
  const startScanning = async () => {
    try {
      setStatus('Запрос доступа к камере...');

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: 640,
          height: 480,
          facingMode: 'environment'
        }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await new Promise((resolve) => {
          if (videoRef.current) {
            videoRef.current.onloadedmetadata = resolve;
          }
        });
        videoRef.current.play();
      }

      streamRef.current = stream;
      setIsScanning(true);
      setStatus('Сканирование... Двигайте камеру');

      // Сканируем каждую секунду
      const interval = setInterval(async () => {
        if (!isScanning) {
          clearInterval(interval);
          return;
        }

        const newPoints = await scanFrame();
        if (newPoints.length > 0) {
          setPoints(prev => {
            const updated = [...prev, ...newPoints];
            // Ограничиваем количество точек для производительности
            return updated.slice(-5000);
          });
        }
      }, 1000);

      // Очистка интервала при остановке
      return () => clearInterval(interval);
    } catch (error) {
      console.error('Ошибка доступа к камере:', error);
      setStatus('Ошибка доступа к камере');
    }
  };

  const stopScanning = () => {
    setIsScanning(false);
    setStatus('Сканирование остановлено');

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const clearPoints = () => {
    setPoints([]);
    setStatus('Точки очищены');
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Заголовок */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            3D Сканер помещения
          </h1>
          <p className="text-gray-600">
            {status}
          </p>
        </div>

        {/* Кнопки управления */}
        <div className="flex flex-wrap gap-4 justify-center mb-6">
          <button
            onClick={startScanning}
            disabled={isScanning || !isModelLoaded}
            className="bg-green-500 hover:bg-green-600 disabled:bg-gray-400 text-white px-6 py-3 rounded-lg font-medium transition-colors"
          >
            {isModelLoaded ? '🎥 Начать сканирование' : '⏳ Загрузка...'}
          </button>

          <button
            onClick={stopScanning}
            disabled={!isScanning}
            className="bg-red-500 hover:bg-red-600 disabled:bg-gray-400 text-white px-6 py-3 rounded-lg font-medium transition-colors"
          >
            ⏹️ Остановить
          </button>

          <button
            onClick={clearPoints}
            className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg font-medium transition-colors"
          >
            🗑️ Очистить
          </button>
        </div>

        {/* Статистика */}
        <div className="text-center mb-4">
          <div className="text-xl font-semibold text-gray-700">
            Точек отсканировано: <span className="text-blue-600">{points.length}</span>
          </div>
        </div>

        {/* 3D вьювер */}
        <div 
          ref={containerRef}
          className="w-full h-96 bg-white rounded-lg shadow-lg border-2 border-gray-300"
        />

        {/* Скрытые элементы для обработки видео */}
        <video ref={videoRef} autoPlay playsInline className="hidden" />
        <canvas ref={canvasRef} className="hidden" />

        {/* Инструкция */}
        <div className="mt-6 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
          <p className="text-yellow-800 text-sm">
            💡 <strong>Совет:</strong> Медленно двигайте камеру вокруг объекта или комнаты для лучшего результата.
            Точки будут накапливаться и формировать 3D облако.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Scanner3D;