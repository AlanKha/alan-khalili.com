import { useState } from "react";
import { BsMusicNoteBeamed, BsX } from "react-icons/bs";
import { musicContent } from "../../data/content";

export default function Music() {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);

  return (
    <div className="music">
      {used && (
        <div id="cafe" className="music-player" hidden={!open}>
          <iframe
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
            src={musicContent.playlistUrl}
            title={musicContent.title}
            height="352"
            width="100%"
          />
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={used ? "cafe" : undefined}
        aria-label={open ? "Close playlist" : `${musicContent.title}: open playlist`}
        onClick={() => {
          setUsed(true);
          setOpen(!open);
        }}
      >
        {open ? <BsX size={22} /> : <BsMusicNoteBeamed size={16} />}
        <span>{open ? "Close" : musicContent.title}</span>
      </button>
    </div>
  );
}
