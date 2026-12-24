import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { S3Storage } from "coze-coding-dev-sdk";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 9091;

// 对象存储（稳定下载通道，不受 dev 预览域名回收影响）
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: "",
  secretKey: "",
  bucketName: process.env.COZE_BUCKET_NAME,
  region: "cn-beijing",
});
const APK_KEY = "xingfu-app_1.1.4_4f6c60e6_0d73b78e.apk";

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
app.get('/api/v1/download-apk', async (req, res) => {
  try {
    // 每次请求动态生成 30 天签名 URL：可持续刷新，链接永不失效
    const signedUrl = await storage.generatePresignedUrl({ key: APK_KEY, expireTime: 2592000 });
    return res.redirect(302, signedUrl);
  } catch (e) {
    // 兜底：本地文件直出
    if (!fs.existsSync(apkPath)) {
      return res.status(500).json({ error: '下载通道不可用' });
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="xingfu-app.apk"');
    return res.sendFile(apkPath);
  }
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
