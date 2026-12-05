import type { PluginInfo } from '@toast-ui/editor';

export function createKakaoMapPlugin(onOpen: () => void) {
  function openMapDialog() {
    onOpen();

    return true;
  }

  return function kakaoMapPlugin(): PluginInfo {
    return {
      markdownCommands: {
        kakaoMap: openMapDialog,
      },
      wysiwygCommands: {
        kakaoMap: openMapDialog,
      },
      toolbarItems: [
        {
          groupIndex: 3,
          itemIndex: 3,
          item: {
            name: 'kakaoMap',
            tooltip: '지도',
            className: 'kakaoMap toastui-editor-toolbar-icons',
            command: 'kakaoMap',
          },
        },
      ],
    };
  };
}
