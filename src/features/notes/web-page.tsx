// A WebView showing one of the pages `yarn build:notes` makes, with typed
// messages both ways. The pages are inline HTML and load nothing from outside.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

import { loadHtml } from './files';

export interface WebPageHandle<Out> {
  send: (message: Out) => void;
}

interface WebPageProps<Out, In> {
  ref: Ref<WebPageHandle<Out>>;
  /** `require('@/assets/notes/….html')` */
  page: number;
  onMessage: (message: In) => void;
  onError: () => void;
}

export function WebPage<Out, In>({ ref, page, onMessage, onError }: WebPageProps<Out, In>) {
  const view = useRef<WebView>(null);
  // The system may end a WebView's process in the background; a new one starts
  // over, asks for everything again and loses only the undo history.
  const [run, setRun] = useState(0);
  const html = useQuery({ queryKey: ['notes', 'html', page], queryFn: () => loadHtml(page), staleTime: Infinity, networkMode: 'always' });
  useImperativeHandle(ref, () => ({
    send: (message) => view.current?.injectJavaScript(`window.receive(${JSON.stringify(message)}); true;`),
  }), []);
  const restart = () => setRun((count) => count + 1);

  const failed = useEffectEvent(onError);
  useEffect(() => {
    if (html.isError) failed();
  }, [html.isError]);
  if (!html.data) return null;
  return (
    <WebView
      key={run}
      ref={view}
      source={{ html: html.data }}
      originWhitelist={['about:*']}
      onMessage={(event) => onMessage(JSON.parse(event.nativeEvent.data) as In)}
      onContentProcessDidTerminate={restart}
      onRenderProcessGone={restart}
      style={styles.view}
      // The page scrolls and zooms itself.
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      setBuiltInZoomControls={false}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      // Typed text opens the keyboard from code, and keeps the size it was drawn at.
      keyboardDisplayRequiresUserAction={false}
      hideKeyboardAccessoryView
      textZoom={100}
      allowsLinkPreview={false}
      dataDetectorTypes={['none']}
      webviewDebuggingEnabled={__DEV__}
    />
  );
}

const styles = StyleSheet.create({ view: { flex: 1, backgroundColor: 'transparent' } });
