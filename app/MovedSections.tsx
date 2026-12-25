import { movedSections } from "../lib/sections";
import MovedSectionsListener from "./MovedSectionsListener";

const redirectScript = `(()=>{const m=${JSON.stringify(movedSections).replace(/</g, "\\u003c")};const k=location.hash.slice(1);if(Object.hasOwn(m,k)&&m[k]!==location.pathname)location.replace(m[k]+location.hash);})()`;

// Servers never see the part of a URL after "#", so old links are forwarded here.
export default function MovedSections() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: redirectScript }} />
      <MovedSectionsListener />
    </>
  );
}
