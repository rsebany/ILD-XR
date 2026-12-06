import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { ARButton } from "three/examples/jsm/webxr/ARButton.js";
import { VRButton } from "three/examples/jsm/webxr/VRButton.js";

export function XRControls() {
  const { gl, scene } = useThree();
  const vrButtonRef = useRef<HTMLElement | null>(null);
  const arButtonRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const exitBtnRef = useRef<HTMLButtonElement | null>(null);
  const savedSceneBackground = useRef<THREE.Color | null>(null);

  useEffect(() => {
    gl.xr.enabled = true;
    if (typeof document === "undefined") return;
    if (vrButtonRef.current || arButtonRef.current) return;

    const onSessionStart = () => {
      document.body.classList.add("xr-ar-overlay");
      // Clear scene background so camera passthrough shows through.
      savedSceneBackground.current = scene.background;
      scene.background = null;
      gl.clearColor(0, 0, 0, 0);
      if (exitBtnRef.current) exitBtnRef.current.style.display = "block";
    };
    const onSessionEnd = () => {
      document.body.classList.remove("xr-ar-overlay");
      // Restore opaque dark background for non-AR viewing.
      if (savedSceneBackground.current) {
        scene.background = savedSceneBackground.current;
        savedSceneBackground.current = null;
      }
      gl.clearColor(0.008, 0.024, 0.090, 1);
      if (exitBtnRef.current) exitBtnRef.current.style.display = "none";
    };
    gl.xr.addEventListener("sessionstart", onSessionStart);
    gl.xr.addEventListener("sessionend", onSessionEnd);

    // Exit AR button — visible only while an immersive session is active.
    const exitBtn = document.createElement("button");
    exitBtn.type = "button";
    exitBtn.setAttribute("data-xr-show", "true");
    exitBtn.setAttribute("aria-label", "Exit AR");
    exitBtn.style.position = "fixed";
    exitBtn.style.top = "1rem";
    exitBtn.style.right = "1rem";
    exitBtn.style.zIndex = "1000";
    exitBtn.style.display = "none";
    exitBtn.style.width = "40px";
    exitBtn.style.height = "40px";
    exitBtn.style.borderRadius = "10px";
    exitBtn.style.border = "1px solid rgba(255,255,255,0.5)";
    exitBtn.style.background = "rgba(2,6,23,0.75)";
    exitBtn.style.color = "#e2e8f0";
    exitBtn.style.cursor = "pointer";
    exitBtn.style.boxShadow = "0 2px 8px rgba(0,0,0,0.45)";
    exitBtn.style.display = "flex";
    exitBtn.style.alignItems = "center";
    exitBtn.style.justifyContent = "center";
    exitBtn.addEventListener("click", () => {
      if (gl.xr.isPresenting) {
        gl.xr.endSession();
      }
    });
    exitBtn.appendChild(
      Object.assign(document.createElementNS("http://www.w3.org/2000/svg", "svg"), {
        width: 20,
        height: 20,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2.5,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        innerHTML: '<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>',
      })
    );
    document.body.appendChild(exitBtn);
    exitBtnRef.current = exitBtn;

    const container = document.createElement("div");
    container.className = "pointer-events-none fixed inset-x-0 bottom-0 z-50 h-16";
    container.setAttribute("data-xr-hide", "true");
    document.body.appendChild(container);
    containerRef.current = container;

    const vrBtn = VRButton.createButton(gl);
    vrBtn.style.position = "absolute";
    vrBtn.style.inset = "auto 0 0 auto";
    container.appendChild(vrBtn);
    vrButtonRef.current = vrBtn;

    const arBtn = ARButton.createButton(gl, {
      optionalFeatures: ["hit-test", "dom-overlay", "local-floor"],
      domOverlay: { root: container },
    });
    arBtn.style.position = "absolute";
    arBtn.style.inset = "auto 1rem 0 1rem";
    arButtonRef.current = arBtn;
    container.appendChild(arBtn);

    return () => {
      gl.xr.removeEventListener("sessionstart", onSessionStart);
      gl.xr.removeEventListener("sessionend", onSessionEnd);
      document.body.classList.remove("xr-ar-overlay");
      if (exitBtnRef.current?.parentElement) {
        exitBtnRef.current.parentElement.removeChild(exitBtnRef.current);
      }
      exitBtnRef.current = null;
      if (vrButtonRef.current?.parentElement) {
        vrButtonRef.current.parentElement.removeChild(vrButtonRef.current);
      }
      if (arButtonRef.current?.parentElement) {
        arButtonRef.current.parentElement.removeChild(arButtonRef.current);
      }
      vrButtonRef.current = null;
      arButtonRef.current = null;
      if (containerRef.current?.parentElement) {
        containerRef.current.parentElement.removeChild(containerRef.current);
      }
      containerRef.current = null;
    };
  }, [gl]);

  return null;
}
