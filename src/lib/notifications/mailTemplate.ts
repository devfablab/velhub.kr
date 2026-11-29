const MAIL_FONT_FAMILY = "'Apple SD Gothic Neo', 'Noto Sans KR','Malgun Gothic', '맑은 고딕', sans-serif";

export function createMailHtml(title: string, body: string) {
  return `
      <table style="border-collapse:collapse;width:100%;border-style:none;margin-left:auto;margin-right:auto" border="0">
        <tr>
          <td>
            <div style="max-width:575px;width:100%;padding:23px;box-sizing:border-box;margin:0 auto"><img style="border-style:none" src="https://velhub.xyz/velhub-1-webmail.png" alt="데브허브" width="106" height="24"></div>
          </td>
        </tr>
        <tr>
          <td>
            <div style="max-width:575px;width:100%;padding:23px;margin:0 auto;box-sizing:border-box;font-family:${MAIL_FONT_FAMILY};color:#181818;">
              <h1>${title}</h1>
              <p>콘텐츠를 중심으로 각자의 공간을 만드는 곳, 데브허브입니다.</p>
              ${body}
              <p><strong style="font-size: 12px">Everyday, Everywhere, Everymoments - velhub</strong></p>
            </div>
          </td>
        </tr>
        <tr>
          <td>
            <div style="max-width:575px;width:100%;padding:23px;margin:0 auto;box-sizing:border-box;font-family:${MAIL_FONT_FAMILY};"><span style="color:#1F1F1F;font-size:12px">&copy; <img src="https://velhub.xyz/velhub-2-webmail.png" alt="데브런닷스튜디오" width="90" height="12"> All rights reserved. <strong style="color:hotpink;padding-left:12px">&hearts; velhub</strong></span></div>
          </td>
        </tr>
      </table>
    `;
}
