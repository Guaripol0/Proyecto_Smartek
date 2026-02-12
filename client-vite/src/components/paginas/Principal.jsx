import React from "react";

const NAVBAR_HEIGHT = 64;
export default function Principal() {
  return (
    <div className="container-fluid p-0">
      <div
        className="w-100"
        style={{ minHeight: `calc(100vh - ${NAVBAR_HEIGHT}px)` }}
      >
        <img
          src="/imagen_provisoria.jpeg"
          alt="Imagen provisoria"
          className="w-100 h-100 d-block"
          style={{ objectFit: "cover", objectPosition: "center" }}
        />
      </div>
    </div>
  );
}
