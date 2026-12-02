import { useState } from 'react';
import { Image, type ImageProps } from 'react-native';
import { MEDIA_PLACEHOLDER } from '@/src/constants/mediaImageMap';

// Capa de livro, filme, série ou atividade. Se a capa enviada pelo painel não carregar
// (sem rede, arquivo removido), mostra a ilustração padrão em vez de um espaço vazio.
export function MediaImage({ source, onError, ...rest }: ImageProps) {
  // Guarda qual endereço falhou: se a fonte mudar (item reciclado na lista), tenta de novo.
  const uri = typeof source === 'object' && source && 'uri' in source ? source.uri : undefined;
  const [failedUri, setFailedUri] = useState<string | undefined>();
  const failed = uri !== undefined && failedUri === uri;

  return (
    <Image
      {...rest}
      source={failed ? MEDIA_PLACEHOLDER : source}
      onError={(event) => {
        setFailedUri(uri);
        onError?.(event);
      }}
    />
  );
}
