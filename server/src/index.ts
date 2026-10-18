import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 9091;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.get('/api/v1/health', (req, res) => {
  console.log('Health check success');
  res.status(200).json({ status: 'ok' });
});

// 提供 APK 安装包下载
const apkPath = '/workspace/projects/client/xingfu-app.apk';
app.get('/api/v1/download-apk', (req, res) => {
  if (!fs.existsSync(apkPath)) {
    return res.status(404).json({ error: '安装包不存在' });
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="xingfu-app.apk"');
  res.sendFile(apkPath);
});

// 下载落地页
const pagePath = path.join(__dirname, '..', 'public', 'download.html');
app.get('/api/v1/download', (req, res) => {
  if (!fs.existsSync(pagePath)) {
    return res.status(404).send('页面不存在');
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.sendFile(pagePath);
});


app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}/`);
});
