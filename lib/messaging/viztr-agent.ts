export async function getViztrAgentReply(message: string, _context?: any): Promise<{ reply: string; shouldHandoff?: boolean; suggestions?: string[] }> {
  const q = (message || '').toLowerCase();
  if (q.includes('price') || q.includes('quote') || q.includes('cost')) {
    return {
      reply: 'Our visualization packages start with Exterior/Interior renders and scale up to full WebXR & 360° Virtual Tours. Visit our Pricing page or Book a Consultation for a tailored quote.',
      suggestions: ['View Pricing', 'Book Consultation'],
    };
  }
  if (q.includes('xr') || q.includes('vr') || q.includes('tour') || q.includes('splat')) {
    return {
      reply: 'VizTR XR World delivers browser-native WebXR, WebAR, 360° Virtual Tours, and Gaussian Splat (VizSplat) experiences with zero app installs required.',
      suggestions: ['Explore XR World', '360° Virtual Tour'],
    };
  }
  return {
    reply: 'Welcome to VizTR! We specialize in photorealistic architectural CGI, 4K walkthrough animations, WebXR, and 360° virtual tours. How can we help with your project?',
    suggestions: ['Explore Studio', 'Explore XR World', 'Book Consultation'],
  };
}
