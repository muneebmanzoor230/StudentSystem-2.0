pipeline {

    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        timeout(time: 30, unit: 'MINUTES')
    }

    environment {

        EC2_HOST =  '54.252.148.124'

        EC2_USER = 'ubuntu'

        DEPLOY_DIR = '/home/ubuntu/StudentManagementSystem2'

    }

    stages {

        // STAGE 1: CHECKOUT SOURCE CODE

        stage('Checkout') {

            steps {

                echo 'Checking out Student Management System'

                checkout scm

            }
        }


        // STAGE 2: VALIDATE PROJECT FILES

        stage('Validate Project') {

            steps {

                sh '''
                    set -e

                    echo "Checking project files..."

                    test -f docker-compose.yaml
                    test -f backend/Dockerfile
                    test -f frontend/Dockerfile
                    test -f database/init.sql
                    test -f nginx/nginx.conf
                    test -f monitoring/Prometheus/prometheus.yml

                    echo "All required project files found."
                '''

            }
        }


        // STAGE 3: PREPARE SSH CONNECTION

        stage('Prepare AWS Connection') {

            steps {

                sshagent(credentials: ['aws-ec2-ssh']) {

                    sh '''
                        set -e

                        mkdir -p ~/.ssh

                        chmod 700 ~/.ssh

                        ssh-keyscan -H "$EC2_HOST" >> ~/.ssh/known_hosts

                        chmod 600 ~/.ssh/known_hosts

                        ssh "$EC2_USER@$EC2_HOST" \
                        "echo 'AWS EC2 connection successful'"
                    '''

                }

            }
        }


        // STAGE 4: TRANSFER PROJECT TO AWS

        stage('Transfer Project') {

            steps {

                sshagent(credentials: ['aws-ec2-ssh']) {

                    sh '''
                        set -e

                        ssh "$EC2_USER@$EC2_HOST" \
                        "mkdir -p '$DEPLOY_DIR'"

                        rsync -az --delete \
                        --exclude='.git/' \
                        --exclude='.env' \
                        --exclude='.qodo/' \
                        --exclude='node_modules/' \
                        --exclude='**/node_modules/' \
                        --exclude='backend/venv/' \
                        --exclude='backend/__pycache__/' \
                        --exclude='**/__pycache__/' \
                        --exclude='*.pyc' \
                        ./ "$EC2_USER@$EC2_HOST:$DEPLOY_DIR/"

                        echo "Project transferred successfully."

                    '''

                }

            }
        }


        // STAGE 5: BUILD AND DEPLOY CONTAINERS

        stage('Build and Deploy') {

            steps {

                sshagent(credentials: ['aws-ec2-ssh']) {

                    sh '''
                        set -e

                        ssh "$EC2_USER@$EC2_HOST" \
                        "DEPLOY_DIR='$DEPLOY_DIR' bash -s" <<'REMOTE'

                        set -e

                        cd "$DEPLOY_DIR"

                        echo "Checking production environment..."

                        if [ ! -f .env ]; then
                            echo "ERROR: Production .env file is missing!"
                            exit 1
                        fi

                        echo "Validating Docker Compose..."

                        docker compose config --quiet

                        echo "Building Docker images..."

                        docker compose build

                        echo "Starting application containers..."

                        docker compose up -d --remove-orphans

                        echo "Checking running containers..."

                        docker compose ps

                        REMOTE

                    '''

                }

            }
        }


        // STAGE 6: DEPLOYMENT VERIFICATION

        stage('Verify Deployment') {

            steps {

                sshagent(credentials: ['aws-ec2-ssh']) {

                    sh '''
                        set -e

                        ssh "$EC2_USER@$EC2_HOST" \
                        "bash -s" <<'REMOTE'

                        set -e

                        echo "Checking application availability..."

                        for i in $(seq 1 12); do

                            if curl -fsS http://127.0.0.1/ >/dev/null; then

                                echo "Application is responding successfully!"

                                exit 0

                            fi

                            echo "Waiting for Nginx..."

                            sleep 5

                        done

                        echo "Application health check failed!"

                        docker compose -f \
                        /home/ubuntu/StudentManagementSystem2/docker-compose.yaml logs --tail=50

                        exit 1

                        REMOTE

                    '''

                }

            }
        }

    }


    // PIPELINE RESULT

    post {

        success {

            echo '''
            ====================================
            DEPLOYMENT SUCCESSFUL!
            Student Management System
            AWS EC2 deployment completed.
            ====================================
            '''

            echo "Application URL: http://${EC2_HOST}"

        }

        failure {

            echo '''
            ====================================
            DEPLOYMENT FAILED!
            Check Jenkins Console Output.
            ====================================
            '''

        }

        always {

            echo 'Jenkins pipeline execution finished.'

        }

    }

}