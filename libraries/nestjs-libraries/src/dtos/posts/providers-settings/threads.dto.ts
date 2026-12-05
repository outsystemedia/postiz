import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

// DesignerPRO addition: reply_control and topic_tag (Threads publishing options).
export type ThreadsReplyControl =
  | 'everyone'
  | 'accounts_you_follow'
  | 'mentioned_only'
  | 'parent_post_author_only'
  | 'followers_only';

export class ThreadsDto {
  @IsOptional()
  @IsBoolean()
  @JSONSchema({
    description:
      'Labels the post as AI generated (Threads shows the "AI info" label). Works for text, image, video and carousel posts.',
  })
  made_with_ai?: boolean;

  @IsOptional()
  @IsIn([
    'everyone',
    'accounts_you_follow',
    'mentioned_only',
    'parent_post_author_only',
    'followers_only',
  ])
  reply_control?: ThreadsReplyControl;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  topic_tag?: string;
}
