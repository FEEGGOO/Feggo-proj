import { useEffect, useRef, useState } from "react";
import api, { errMsg } from "../services/api.js";
import Icon from "./Icons.jsx";
import Modal from "./Modal.jsx";
import { useToast } from "./Toast.jsx";

const MAX_FILES = 10;
const MAX_MB = 8;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function CreatePostModal({ onClose, onCreated }) {
  const [files, setFiles] = useState([]);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);
  const toast = useToast();

  const previews = files.map((f) => URL.createObjectURL(f));
  useEffect(() => () => previews.forEach(URL.revokeObjectURL), [files]); // eslint-disable-line

  const addFiles = (list) => {
    const incoming = Array.from(list);
    for (const f of incoming) {
      if (!OK_TYPES.includes(f.type)) return setError(`"${f.name}" is not a JPG, PNG or WebP image.`);
      if (f.size > MAX_MB * 1024 * 1024) return setError(`"${f.name}" is bigger than ${MAX_MB} MB.`);
    }
    if (files.length + incoming.length > MAX_FILES) return setError(`You can add up to ${MAX_FILES} photos.`);
    setError("");
    setFiles([...files, ...incoming]);
  };

  const submit = async () => {
    if (!files.length) return setError("Add at least one photo.");
    setBusy(true);
    setError("");
    const form = new FormData();
    files.forEach((f) => form.append("images", f));
    form.append("caption", caption);
    try {
      const { data } = await api.post("/posts", form);
      toast("Your post is live");
      onCreated?.(data.post);
      onClose();
    } catch (e) {
      setError(errMsg(e));
      setBusy(false);
    }
  };

  return (
    <Modal title="Create post" onClose={onClose}>
      <div className="create">
        <div
          className="dropzone"
          onClick={() => input.current.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addFiles(e.dataTransfer.files);
          }}
        >
          <Icon name="camera" size={30} />
          <p>
            <b>Choose photos</b> or drag them here
          </p>
          <small>JPG, PNG or WebP · up to {MAX_MB} MB each · max {MAX_FILES} photos</small>
          <input
            ref={input}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp"
            hidden
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {files.length > 0 && (
          <div className="thumbs">
            {previews.map((src, i) => (
              <div className="thumb" key={src}>
                <img src={src} alt="" />
                <button onClick={() => setFiles(files.filter((_, n) => n !== i))} aria-label="Remove photo">
                  <Icon name="x" size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <textarea
          placeholder="Write a caption…"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={2200}
          rows={3}
        />
        <small className="muted right">{caption.length}/2200</small>

        {error && <p className="error">{error}</p>}
        <button className="btn primary block" onClick={submit} disabled={busy}>
          {busy ? "Sharing…" : "Share post"}
        </button>
      </div>
    </Modal>
  );
}
