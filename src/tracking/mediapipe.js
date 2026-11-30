// MediaPipe 얼굴 검출기(BlazeFace short range)를 불러온다.
// 창문 모드를 처음 켤 때만 CDN에서 받아온다 (WASM 약 15MB, 이후에는 브라우저가 캐시).
// 버전을 고정해서 라이브러리가 갑자기 바뀌어도 영향을 받지 않게 한다. (2026-11 기준 npm latest = 1.2.3)
// 영상 처리는 전부 브라우저 안에서 일어나고, 카메라 영상은 어디로도 전송되지 않는다.

export const MEDIAPIPE_VERSION = '1.2.3';
const BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`;
export const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

let pending = null;

/** @returns {Promise<any>} MediaPipe FaceDetector (VIDEO 모드, CPU 실행) */
export function loadFaceDetector() {
  if (!pending) {
    pending = (async () => {
      const vision = await import(`${BASE}/vision_bundle.mjs`);
      const fileset = await vision.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
      // 블랙홀 렌더링이 GPU를 많이 쓰므로 얼굴 검출은 CPU(WASM)로 돌린다.
      return vision.FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'CPU' },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.5,
      });
    })();
    pending.catch(() => {
      pending = null; // 실패하면 다음에 다시 시도할 수 있게
    });
  }
  return pending;
}
