import mysql.connector

def get_db():
    return mysql.connector.connect(
        host="localhost",
        port=3306, # Add your custom port here if not 3306
        user="root",
        password="", # Make sure your root password is correct or blank
        database="student_db"
    )
