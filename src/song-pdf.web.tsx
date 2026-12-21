import { useState } from 'react';
import { Modal, View } from 'react-native';
import { backend, unwrap } from './data';
import { Button, Message, styles, Title } from './ui';

export function SongPdf({ path, kindLabel, songTitle, close }: {
  path: string; kindLabel: string; songTitle: string; close: () => void;
  previous?: () => void; next?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    setBusy(true);
    setError('');
    try {
      const filename = songTitle.replace(/[\\/]/g, '-') + ' - ' + kindLabel + '.pdf';
      const result = unwrap(await backend!.storage.from('song-pdfs')
        .createSignedUrl(path, 300, { download: filename }));
      if (!result) throw new Error('PDF indisponível.');
      const link = document.createElement('a');
      link.href = result.signedUrl;
      link.click();
    } catch {
      setError('Não foi possível baixar o PDF.');
    } finally {
      setBusy(false);
    }
  }

  return <Modal onRequestClose={close} presentationStyle="fullScreen">
    <View style={[styles.content, styles.narrow]}>
      <Title>{kindLabel}</Title>
      <Message>{songTitle}</Message>
      <Button label={busy ? 'Preparando…' : 'Baixar PDF'} icon="download" disabled={busy} onPress={download} />
      {!!error && <Message error>{error}</Message>}
      <Button label="Voltar" secondary onPress={close} />
    </View>
  </Modal>;
}
