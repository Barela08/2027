import QRCode from 'qrcode';

export interface QrCardExportOptions {
  url: string;
  topText: string;
  bottomText: string;
  brandText?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  const topCurveHeight = size * 0.3;
  ctx.moveTo(0, topCurveHeight);
  ctx.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, topCurveHeight);
  ctx.bezierCurveTo(-size / 2, (size + topCurveHeight) / 2, 0, size * 0.85, 0, size);
  ctx.bezierCurveTo(
    0,
    size * 0.85,
    size / 2,
    (size + topCurveHeight) / 2,
    size / 2,
    topCurveHeight
  );
  ctx.bezierCurveTo(size / 2, 0, 0, 0, 0, topCurveHeight);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export async function renderQrCardDataUrl(options: QrCardExportOptions): Promise<string> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context.');
  }

  // Deep burgundy card background matching the exact video card
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#811e35');
  gradient.addColorStop(0.55, '#72192e');
  gradient.addColorStop(1, '#5e1325');
  drawRoundedRect(ctx, 0, 0, width, height, 68);
  ctx.fillStyle = gradient;
  ctx.fill();

  // Soft blush inner highlight ring
  drawRoundedRect(ctx, 26, 26, width - 52, height - 52, 48);
  ctx.strokeStyle = 'rgba(248, 214, 222, 0.14)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Ensure web font is ready if available
  try {
    await document.fonts.ready;
  } catch {
    // Fallback font still renders cleanly
  }

  // Top heading: "a little surprise"
  ctx.fillStyle = '#f8d2d9';
  ctx.font = 'italic 78px "Courgette", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(options.topText || 'a little surprise', width / 2, 165);

  // White rounded QR frame
  const boxSize = 810;
  const boxX = (width - boxSize) / 2;
  const boxY = 265;
  ctx.save();
  ctx.shadowColor = 'rgba(20, 4, 10, 0.34)';
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, boxX, boxY, boxSize, boxSize, 48);
  ctx.fillStyle = '#fdf8f5';
  ctx.fill();
  ctx.restore();

  // Render crisp QR code matrix inside white frame
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, options.url, {
    width: 710,
    margin: 1,
    errorCorrectionLevel: options.url.length > 400 ? 'M' : 'H',
    color: {
      dark: '#75192f',
      light: '#fdf8f5',
    },
  });
  ctx.drawImage(qrCanvas, boxX + 50, boxY + 50, 710, 710);

  // Center white heart cutout + solid burgundy heart emblem
  const centerX = width / 2;
  const centerY = boxY + boxSize / 2;
  ctx.beginPath();
  ctx.arc(centerX, centerY, 74, 0, Math.PI * 2);
  ctx.fillStyle = '#fdf8f5';
  ctx.fill();

  drawHeart(ctx, centerX, centerY - 46, 98, '#75192f');

  // Bottom prompt: "scan to open it"
  ctx.fillStyle = '#f8d2d9';
  ctx.font = 'italic 58px "Courgette", Georgia, serif';
  ctx.fillText(options.bottomText || 'scan to open it', width / 2, 1175);

  // Subtle HackifyPro brand attribution
  ctx.fillStyle = 'rgba(248, 210, 217, 0.62)';
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(options.brandText ?? 'A product of HackifyPro', width / 2, 1272);

  return canvas.toDataURL('image/png');
}
