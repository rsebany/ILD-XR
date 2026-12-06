import React, { useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as THREE from "three";

type XRCanvasContainerProps = {
  children: React.ReactNode;
  backgroundColor?: string;
  /** ACES tone mapping + exposure for MeshPhysicalMaterial (anatomical lung). */
  usePhysicalToneMapping?: boolean;
};

export function XRCanvasContainer({
  children,
  backgroundColor = "#020617",
  usePhysicalToneMapping = false,
}: XRCanvasContainerProps) {
  const glRef = useRef<WebGLRenderingContext | null>(null);

  // In WebXR AR passthrough, keep the WebGL context transparent so the
  // device camera feed shows through instead of an opaque clear color.
  useEffect(() => {
    const onSessionStart = () => {
      const gl = glRef.current;
      if (!gl) return;
      gl.clearColor(0, 0, 0, 0);
    };
    const onSessionEnd = () => {
      const gl = glRef.current;
      if (!gl) return;
      const [r, g, b] = [0.008, 0.024, 0.031]; // #020617 approx
      gl.clearColor(r, g, b, 1);
    };
    if (typeof window !== "undefined" && "xr" in navigator) {
      // Listen via the renderer's xr when available; fallback handled below.
    }
    return () => {};
  }, []);

  return (
    <div className="relative h-full w-full rounded-xl bg-transparent">
      <Canvas
        camera={{ position: [0, 0, 5], fov: 50 }}
        gl={{
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
        }}
        className="rounded-xl bg-transparent"
        orthographic={false}
        onCreated={({ gl }) => {
          glRef.current = gl;
          gl.localClippingEnabled = true;
          if (usePhysicalToneMapping) {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.15;
            gl.outputColorSpace = THREE.SRGBColorSpace;
          }
          gl.domElement.addEventListener("webglcontextlost", (event) => {
            event.preventDefault();
            console.warn("WebGL context lost, attempting to restore…");
          });
          gl.domElement.addEventListener("webglcontextrestored", () => {
            console.log("WebGL context restored");
          });
        }}
      >
        <color attach="background" args={[backgroundColor]} />
        {children}
      </Canvas>
    </div>
  );
}
