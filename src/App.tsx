import React, { useState } from "react";
import {
  Box,
  Button,
  TextField,
  Typography,
  Stack,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Container,
  Divider,
  Backdrop,
  CircularProgress,
} from "@mui/material";
import Grid from "@mui/material/Grid2";

const languageOptions = [
  { code: "eng", name: "English" },
  { code: "mon", name: "Mongolian" },
  { code: "chi", name: "Chinese" },
  { code: "kor", name: "Korean" },
  { code: "fra", name: "French" },
  { code: "spa", name: "Spanish" },
  { code: "ger", name: "German" },
  // Add more 3-letter codes as needed
];

export default function App() {
  const [videoPath, setVideoPath] = useState("");
  const [noAudioPath, setNoAudioPath] = useState("");
  const [audio1Path, setAudio1Path] = useState("");
  const [audio1Name, setAudio1Name] = useState("Audio1");
  const [audio1Lang, setAudio1Lang] = useState("eng");
  const [audio2Path, setAudio2Path] = useState("");
  const [audio2Name, setAudio2Name] = useState("Audio2");
  const [audio2Lang, setAudio2Lang] = useState("mon");
  const [status, setStatus] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const ipc = window.electron?.ipcRenderer;

  const handleSelectVideo = async () => {
    if (!ipc) return;
    const video = await ipc.invoke("select-video");
    if (!video) return;

    setVideoPath(video);
    setStatus("Бичлэгийг болон аудиог бэлдэж байна...");
    setIsLoading(true);

    const result = await ipc.invoke("remove-and-extract-audio", video);
    if (!result) return setStatus("Failed to process video");

    setNoAudioPath(result.noAudio);
    setAudio1Path(result.audio); // prefill Audio1 with extracted audio
    setStatus("Бичлэг болон аудио бэлэн болсон.");
    setIsLoading(false);
  };

  const handleSelectAudio1 = async () => {
    if (!ipc) return;
    const path = await ipc.invoke("select-audio");
    if (path) setAudio1Path(path);
  };

  const handleSelectAudio2 = async () => {
    if (!ipc) return;
    const path = await ipc.invoke("select-audio");
    if (path) setAudio2Path(path);
  };

  const handleSaveMerged = async () => {
    if (!ipc || !noAudioPath || !audio1Path || !audio2Path) return;
    setIsLoading(true);
    setStatus("Бүх файлийг нэгтгэж байна...");

    const output = await ipc.invoke("merge-video-audio", {
      video: noAudioPath,
      audios: [
        { path: audio1Path, name: audio1Name, language: audio1Lang },
        { path: audio2Path, name: audio2Name, language: audio2Lang },
      ],
    });

    if (!output) return setStatus("Failed to merge video");
    setStatus(`Нэгтэгсэн файлийн байршил: ${output}`);
    setIsLoading(false);
  };

  return (
    <Container maxWidth="sm">
      <Backdrop
        sx={(theme) => ({ color: "#fff", zIndex: theme.zIndex.drawer + 1 })}
        open={isLoading}
      >
        <Stack alignItems="center">
          <CircularProgress color="inherit" />
          {status && (
            <Typography variant="body2" mt={2}>
              {status}
            </Typography>
          )}
        </Stack>
      </Backdrop>
      <Grid container spacing={2} mt={5}>
        <Grid size={12}>
          <Button variant="contained" onClick={handleSelectVideo} fullWidth>
            Бичлэг сонгох & Дуу арилгах
          </Button>
        </Grid>
        <Grid size={12}>
          {noAudioPath && (
            <Typography variant="body2">
              Аудио-гүй бичлэгийн байршил: {noAudioPath}
            </Typography>
          )}
          <Divider sx={{ mt: 2 }} />
        </Grid>

        <Grid size={12}>
          {audio1Path && (
            <Typography variant="body2">
              Үндсэн аудио-гийн байршил {audio1Path}
            </Typography>
          )}
          <Divider sx={{ mt: 2, mb: 4 }} />
        </Grid>
        <Grid size={6}>
          <Stack direction="row" spacing={1} alignItems="center">
            <FormControl sx={{ minWidth: 120 }} fullWidth>
              <InputLabel>Аудио 1</InputLabel>
              <Select
                value={audio1Lang}
                label="Аудио 1"
                onChange={(e) => setAudio1Lang(e.target.value)}
              >
                {languageOptions.map((opt) => (
                  <MenuItem key={opt.code} value={opt.code}>
                    {opt.name} ({opt.code})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </Grid>

        <Grid size={6}>
          <Stack direction="row" spacing={1} style={{ height: "100%" }}>
            <Button variant="outlined" onClick={handleSelectAudio1} fullWidth>
              Аудио 1 сонгох
            </Button>
          </Stack>
        </Grid>

        <Grid size={12}>
          {audio1Path && <Typography variant="body2">{audio1Path}</Typography>}
        </Grid>

        <Grid size={6}>
          <Stack direction="row" spacing={1} alignItems="center">
            <FormControl sx={{ minWidth: 120 }} fullWidth>
              <InputLabel>Аудио 2</InputLabel>
              <Select
                value={audio2Lang}
                label="Аудио 2"
                onChange={(e) => setAudio2Lang(e.target.value)}
              >
                {languageOptions.map((opt) => (
                  <MenuItem key={opt.code} value={opt.code}>
                    {opt.name} ({opt.code})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </Grid>
        <Grid size={6}>
          <Stack direction="row" spacing={1} sx={{ height: "100%" }}>
            <Button variant="outlined" onClick={handleSelectAudio2} fullWidth>
              Аудио 2 сонгох
            </Button>
          </Stack>
        </Grid>
        <Grid size={12}>
          {audio2Path && <Typography variant="body2">{audio2Path}</Typography>}
        </Grid>

        <Grid size={12} mt={5}>
          <Stack>
            <Button
              variant="contained"
              color="success"
              onClick={handleSaveMerged}
              disabled={!noAudioPath || !audio1Path || !audio2Path}
              fullWidth
            >
              Бүх файлийг нэгтгэх
            </Button>
            {status && (
              <Typography variant="body2" alignSelf="center" mt={1}>
                {status}
              </Typography>
            )}
          </Stack>
        </Grid>
      </Grid>
    </Container>
  );
}
