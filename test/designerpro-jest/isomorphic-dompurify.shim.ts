// DesignerPRO addition — Jest-only shim. isomorphic-dompurify v3 ships its own
// ESM-only jsdom dependency chain that Jest's CommonJS runtime cannot load;
// build the same DOMPurify instance on the workspace's CommonJS jsdom instead.
import createDOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';

const DOMPurify = createDOMPurify(new JSDOM('').window as any);
export default DOMPurify;
