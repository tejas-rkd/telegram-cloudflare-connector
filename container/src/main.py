import logging
from http import HTTPStatus

from connector import TelegramConnector
from telegram import get_telegram_client
from timescale import get_timescale_client
from flask import Flask, request, jsonify

logging.getLogger().setLevel(logging.INFO)

app = Flask(__name__)

timescale = get_timescale_client()

@app.route("/", methods=["POST"])
def run_connector():
    logging.info("Container initialized")

    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "Missing request body"}), HTTPStatus.BAD_REQUEST
        
        api_id = data.get("apiId")
        api_hash = data.get("apiHash")
        session_str = data.get("sessionStr")

        if not all([api_id, api_hash, session_str]):
            return jsonify({"error": "Missing required credentials (apiId, apiHash, sessionStr)"}), HTTPStatus.BAD_REQUEST

        telegram = get_telegram_client(api_id, api_hash, session_str)
        
        connector = TelegramConnector(timescale, telegram)
        logging.info("TelegramConnector instance created")
        connector.start()
        return jsonify({"status": "Connector finished"}), HTTPStatus.OK
    except Exception as e:
        logging.error(f"Error in run_connector: {e}")
        return jsonify({"error": str(e)}), HTTPStatus.INTERNAL_SERVER_ERROR
