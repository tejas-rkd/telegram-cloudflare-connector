from telethon import TelegramClient
from telethon.sessions import StringSession


def get_telegram_client(api_id, api_hash, session_str):
    string_session = StringSession(session_str)
    return TelegramClient(
        session=string_session, api_id=int(api_id), api_hash=api_hash
    )
