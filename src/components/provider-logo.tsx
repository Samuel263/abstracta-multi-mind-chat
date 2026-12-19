import Claude from '@lobehub/icons/es/Claude/components/Color';
import Gemini from '@lobehub/icons/es/Gemini/components/Color';
import OpenAI from '@lobehub/icons/es/OpenAI/components/Mono';
import OpenRouter from '@lobehub/icons/es/OpenRouter/components/Mono';
import Groq from '@lobehub/icons/es/Groq/components/Mono';
import Mistral from '@lobehub/icons/es/Mistral/components/Color';
import DeepSeek from '@lobehub/icons/es/DeepSeek/components/Color';
import Grok from '@lobehub/icons/es/Grok/components/Mono';
import Together from '@lobehub/icons/es/Together/components/Color';
import Fireworks from '@lobehub/icons/es/Fireworks/components/Color';
import Cerebras from '@lobehub/icons/es/Cerebras/components/Color';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ProviderId } from '@/lib/model-providers';

export function ProviderLogo({ provider, size = 20 }: { provider: ProviderId; size?: number }) {
  const props = { size, 'aria-hidden': true as const, className: 'provider-logo' };
  switch (provider) {
    case 'anthropic': return <Claude {...props} />;
    case 'google': return <Gemini {...props} />;
    case 'openai': return <OpenAI {...props} />;
    case 'openrouter': return <OpenRouter {...props} />;
    case 'groq': return <Groq {...props} style={{ color: '#F55036' }} />;
    case 'mistral': return <Mistral {...props} />;
    case 'deepseek': return <DeepSeek {...props} />;
    case 'xai': return <Grok {...props} />;
    case 'together': return <Together {...props} />;
    case 'fireworks': return <Fireworks {...props} />;
    case 'cerebras': return <Cerebras {...props} />;
  }
}
// Existing picker uses DOM-based animation; only trusted library artwork becomes markup.
export function providerLogoMarkup(provider: ProviderId, size = 20) {
  return renderToStaticMarkup(<ProviderLogo provider={provider} size={size} />);
}
