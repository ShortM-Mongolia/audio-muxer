const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const ffmpeg = require("fluent-ffmpeg");
const fs = require("fs");

// Determine ffmpeg path depending on dev/production
let ffmpegPath;
if (app.isPackaged) {
  // Use bundled ffmpeg binary
  ffmpegPath = path.join(process.resourcesPath, "ffmpeg");
} else {
  // Dev mode: system ffmpeg
  ffmpegPath = "ffmpeg";
}

ffmpeg.setFfmpegPath(ffmpegPath);

const iconPath = app.isPackaged
  ? path.join(process.resourcesPath, "icon.icns") // points inside .app
  : path.join(__dirname, "buildResources", "icon.icns"); // dev

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 700,
    title: "ShortM Audio Muxer v0.0.1",
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (app.isPackaged) {
    win.loadFile(path.join(__dirname, "build", "index.html"));
  } else {
    win.loadURL("http://localhost:3000");
  }

  // win.webContents.openDevTools();
}

if (!app.isPackaged && process.platform === "darwin") {
  const { nativeImage } = require("electron");
  app.dock.setIcon(nativeImage.createFromPath(iconPath));
}

app.whenReady().then(createWindow);

// ------------------ IPC Handlers ------------------

// 1️⃣ Select Video
ipcMain.handle("select-video", async () => {
  const res = await dialog.showOpenDialog({
    properties: ["openFile"],
    filters: [{ name: "Videos", extensions: ["mp4"] }],
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  return res.filePaths[0];
});

// 2️⃣ Select Audio
ipcMain.handle("select-audio", async () => {
  const res = await dialog.showOpenDialog({
    properties: ["openFile"],
    filters: [{ name: "Audios", extensions: ["mp3", "m4a", "wav"] }],
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  return res.filePaths[0];
});

// 3️⃣ Remove audio from video
ipcMain.handle("remove-and-extract-audio", async (_, videoPath) => {
  try {
    if (!videoPath) return null;

    const videoDir = path.dirname(videoPath);
    const baseName = path.basename(videoPath, ".mp4");

    // Create output folder
    const outputFolder = path.join(videoDir, `${baseName}_output`);
    if (!fs.existsSync(outputFolder)) fs.mkdirSync(outputFolder);

    const noAudioOutput = path.join(outputFolder, `${baseName}_noaudio.mp4`);
    const audioOutput = path.join(outputFolder, `${baseName}_extracted.m4a`);

    // 1️⃣ Remove audio
    await new Promise((resolve, reject) => {
      ffmpeg(videoPath)
        .noAudio()
        .save(noAudioOutput)
        .on("end", resolve)
        .on("error", (err) => {
          console.error("Remove audio error:", err);
          reject(err);
        });
    });

    // 2️⃣ Extract audio
    await new Promise((resolve, reject) => {
      ffmpeg(videoPath)
        .noVideo()
        .audioCodec("aac")
        .save(audioOutput)
        .on("end", resolve)
        .on("error", (err) => {
          console.error("Extract audio error:", err);
          reject(err);
        });
    });

    return { noAudio: noAudioOutput, audio: audioOutput };
  } catch (err) {
    console.error(err);
    return null;
  }
});

// 4️⃣ Merge video + multiple audios
ipcMain.handle("merge-video-audio", async (_, { video, audios }) => {
  try {
    const fs = require("fs");
    const path = require("path");
    const ffmpeg = require("fluent-ffmpeg");

    if (!video || !audios || audios.length === 0) return null;

    const videoDir = path.dirname(video);
    const baseName = path.basename(video, ".mp4");
    const outputFolder = path.join(videoDir, `${baseName}_output`);
    if (!fs.existsSync(outputFolder)) fs.mkdirSync(outputFolder);

    const outputPath = path.join(outputFolder, `${baseName}_merged.mp4`);

    let command = ffmpeg(video);

    // Add audio inputs
    audios.forEach((a) => command.input(a.path));

    // Map video + audios
    const mapOptions = ["-map 0:v"];
    audios.forEach((_, idx) => mapOptions.push(`-map ${idx + 1}:a`));

    // Language metadata
    const metadataOptions = [];
    audios.forEach((a, idx) => {
      if (a.language)
        metadataOptions.push(`-metadata:s:a:${idx} language=${a.language}`);
    });

    await new Promise((resolve, reject) => {
      command
        .outputOptions([
          ...mapOptions,
          ...metadataOptions,
          "-c:v copy",
          "-c:a aac",
          "-b:a 192k",
        ])
        .save(outputPath)
        .on("end", resolve)
        .on("error", reject);
    });

    return outputPath;
  } catch (err) {
    console.error(err);
    return null;
  }
});
