import logging
import json
import os
from http import HTTPStatus

from connector import TelegramConnector
from telegram import get_telegram_client
from timescale import get_timescale_client
from flask import Flask, request, jsonify

logging.getLogger().setLevel(logging.INFO)

app = Flask(__name__)

timescale = get_timescale_client()

def get_account_credentials(account_id):
    accounts = json.loads(os.environ.get("TELEGRAM_ACCOUNTS", "[]"))
    for account in accounts:
        if account.get("id") == account_id:
            return account
    return None

@app.route("/", methods=["GET"])
def run_connector():
    logging.info("Container initialized")

    try:
        account_id = request.args.get("id")
        if not account_id:
            return jsonify({"error": "Missing required 'id' parameter"}), HTTPStatus.BAD_REQUEST
        
        account = get_account_credentials(account_id)
        if not account:
            return jsonify({"error": f"Account '{account_id}' not found in TELEGRAM_ACCOUNTS"}), HTTPStatus.NOT_FOUND
        
        api_id = account.get("apiId")
        api_hash = account.get("apiHash")
        session_str = account.get("sessionStr")

        if not all([api_id, api_hash, session_str]):
            return jsonify({"error": "Missing required credentials (apiId, apiHash, sessionStr) for account"}), HTTPStatus.BAD_REQUEST

        telegram = get_telegram_client(api_id, api_hash, session_str)
        
        connector = TelegramConnector(timescale, telegram)
        logging.info("TelegramConnector instance created")
        connector.start()
        return jsonify({"status": "Connector finished"}), HTTPStatus.OK
    except Exception as e:
        logging.error(f"Error in run_connector: {e}")
        return jsonify({"error": str(e)}), HTTPStatus.INTERNAL_SERVER_ERROR
