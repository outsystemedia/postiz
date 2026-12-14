import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { MediaService } from '@gitroom/nestjs-libraries/database/prisma/media/media.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';
import { describeUploadError } from '@gitroom/nestjs-libraries/chat/tools/upload.from.url.tool';

// ChatGPT only hands a file the user attached in the conversation to a tool
// whose descriptor lists that input in _meta["openai/fileParams"]. It then
// fills the input with this object, download_url being a temporary link the
// server can fetch. The four properties, and only the first two required,
// are what the Apps SDK checks a file param against.
const openAiFile = z.object({
  download_url: z.string().describe('Temporary link to download the file'),
  file_id: z.string().describe('Id of the file in the conversation'),
  mime_type: z.string().optional(),
  file_name: z.string().optional(),
});

@Injectable()
export class UploadFileTool implements AgentToolInterface {
  constructor(private _mediaService: MediaService) {}
  name = 'uploadFileTool';
  // only an MCP host that fills openai/fileParams (ChatGPT) can call it
  mcpOnly = true;

  run() {
    return createTool({
      id: 'uploadFileTool',
      description: `Upload an image or video the user attached in this conversation into the media library.
Use this when the user attached the media to the chat (or it was created in the chat) and wants it in a post: pass the attached file as the file input. Do not ask the user for a URL or to upload it again, and do not use uploadWidgetTool for a file that is already in the conversation.
Returns the hosted media { id, path, status } to use as an attachment (or as the src of an <img> in the content, when the channel rules say pictures go inside the content), or { error } on failure.
Set adjust to true (off by default) to adjust the media to the platforms' limits after the upload, with the same rules as uploadFromUrlTool; the status is then "processing" until the adjusted file is in place, check it with mediaStatusTool and the returned id before publishing.`,
      mcp: {
        annotations: {
          title: 'Upload Media From Conversation',
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
        _meta: {
          'openai/fileParams': ['file'],
        },
      },
      inputSchema: z.object({
        file: openAiFile.describe(
          'The image or video the user attached in the conversation'
        ),
        adjust: z
          .boolean()
          .optional()
          .describe(
            "Adjust the media to the platforms' limits (resize and re-encode) after the upload. Defaults to false"
          ),
      }),
      outputSchema: z.object({
        id: z.string().optional(),
        path: z.string().optional(),
        status: z.string().optional(),
        error: z.string().optional(),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        try {
          const org = JSON.parse(
            (context?.requestContext as any)?.get('organization') as string
          );

          // the type is sniffed from the bytes, so the link needs no extension
          return await this._mediaService.uploadFromUrl(
            org.id,
            inputData.file.download_url,
            inputData.adjust
          );
        } catch (err) {
          return {
            error: `Failed to upload the attached file: ${describeUploadError(err)}. Only images (jpeg, png, gif, webp, avif, bmp, tiff) up to 10 MB and mp4 videos are accepted`,
          };
        }
      },
    });
  }
}
